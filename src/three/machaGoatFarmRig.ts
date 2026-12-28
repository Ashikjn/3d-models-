import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  MachaBottomId,
  MachaGoatFarmConfig,
  MachaPropId,
  MachaShirtId,
  MachaShotId,
  MachaWeatherId,
} from '../types/studio';

export interface MachaCameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  instantCut?: boolean;
}

export interface MachaGoatFarmController {
  root: THREE.Group;
  applyConfig: (config: MachaGoatFarmConfig) => void;
  setShotProgress: (shot: MachaShotId, t: number) => void;
  update: (elapsed: number, dt: number) => void;
  getShotCamera: (shot: MachaShotId, t: number) => MachaCameraPose;
  setExportPBRMode: (enabled: boolean) => void;
  getStats: () => {
    goatCount: number;
    heroGoatCount: number;
    kidCount: number;
    uniqueGoatSignatures: number;
    behaviorStatesActive: string[];
    groundRoughness: number;
    slatRoughness: number;
    rainVisible: boolean;
    roofVisible: boolean;
  };
  dispose: () => void;
}

const FLOOR_Y = 1.18; // ~3.9 ft elevated Macha floor
const SLAT_THICKNESS = 0.05;
const SLAT_TOP_Y = FLOOR_Y;
const SHED_W = 10.2;
const SHED_D = 5.2;
const SHED_HALF_W = SHED_W / 2;
const SHED_HALF_D = SHED_D / 2;

const RAMP_X_CENTER = 3.35;
const RAMP_W = 1.45;
const RAMP_Z_START = SHED_HALF_D; // 2.6
const RAMP_Z_END = 5.75;
const RAMP_Y_START = SLAT_TOP_Y;
const RAMP_Y_END = 0.02;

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

function easeWhipPan(t: number): number {
  const x = clamp01(t);
  // Crisp fast whip across the middle transition from Napier field to chaff cutter
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function lerpPose(a: MachaCameraPose, b: MachaCameraPose, t: number): MachaCameraPose {
  const k = smoothstep(t);
  return {
    position: a.position.clone().lerp(b.position, k),
    target: a.target.clone().lerp(b.target, k),
    fov: a.fov + (b.fov - a.fov) * k,
  };
}

function seededRandom(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function normalizeForMerge(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g.clone();
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  if (out.getAttribute('uv')) out.deleteAttribute('uv');
  if (out.getAttribute('color')) out.deleteAttribute('color');
  return out;
}

function safeMerge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geos.length === 0) return new THREE.BoxGeometry(0.05, 0.05, 0.05);
  const norm = geos.map(normalizeForMerge);
  const merged = mergeGeometries(norm, false);
  norm.forEach((g) => g.dispose());
  geos.forEach((g) => g.dispose());
  if (!merged) return new THREE.BoxGeometry(0.05, 0.05, 0.05);
  merged.computeVertexNormals();
  return merged;
}

function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeMat(
  color: THREE.ColorRepresentation,
  roughness = 0.84,
  metalness = 0.04,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: false,
    ...extra,
  });
}

function getRampHeightAtZ(z: number): number {
  const t = clamp01((z - RAMP_Z_START) / (RAMP_Z_END - RAMP_Z_START));
  return RAMP_Y_START + (RAMP_Y_END - RAMP_Y_START) * t;
}

// =============================================================================
// SCULPTED ANATOMICAL GOAT BUILDER & NON-LOOPING AI STATE TYPES
// =============================================================================
type GoatCoatFamily =
  | 'glossy-black'
  | 'dark-brown'
  | 'tan'
  | 'white'
  | 'spotted'
  | 'patched';

type GoatAgeClass = 'kid' | 'juvenile' | 'adult';
type GoatHornStyle = 'none' | 'bud' | 'short-curve' | 'scimitar' | 'spiral';
type GoatAIState = 'eat' | 'drink' | 'rest' | 'walk' | 'alert' | 'nurse' | 'follow' | 'hop' | 'ramp';

interface PenBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  wallMinX: number;
  wallMaxX: number;
  wallMinZ: number;
  wallMaxZ: number;
  floorY: number;
  troughZs: number[];
  bucketPoints: Array<{ x: number; z: number }>;
}

interface GoatAppearance {
  signature: string;
  age: GoatAgeClass;
  coat: GoatCoatFamily;
  baseHex: string;
  secondaryHex: string;
  scale: number;
  lenScale: number;
  girthScale: number;
  neckScale: number;
  earLen: number;
  earDroop: number;
  hornStyle: GoatHornStyle;
  hornLen: number;
  isBuck: boolean;
  isMother: boolean;
  beardLen: number;
  tailCurl: number;
  spotSeed: number;
}

interface LegRig {
  hip: THREE.Group;
  knee: THREE.Group;
  isFront: boolean;
}

interface GoatEntry {
  index: number;
  group: THREE.Group;
  bodyRoot: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  tailPivot: THREE.Group;
  earL: THREE.Object3D;
  earR: THREE.Object3D;
  legs: { fl: LegRig; fr: LegRig; bl: LegRig; br: LegRig };
  appearance: GoatAppearance;
  pen: PenBounds;
  state: GoatAIState;
  stateTimer: number;
  stateElapsed: number;
  targetPos: THREE.Vector3;
  targetYaw: number;
  walkPhase: number;
  restBlend: number; // 0 = standing, 1 = lying down flush on slats
  standBodyY: number;
  restBodyY: number;
  baseYOffset: number;
  reachRadius: number;
  seed: number;
  rng: () => number;
  isHero: boolean;
  isExtra: boolean;
  motherIndex: number | null;
  kidIndex: number | null;
  lastDrinkBucket: { x: number; z: number } | null;
  hopCooldown: number;
  hopAirTime: number;
  hopHeight: number;
  lookTargetYaw: number;
  lookTimer: number;
  earTwitchTimer: number;
}

interface BirdEntry {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  angle: number;
  radius: number;
  speed: number;
  height: number;
  phase: number;
  centerX: number;
  centerZ: number;
}

// Create a single continuous, watertight sculpted goat torso mesh with GUARANTEED outward normals & stitched UV seam
function buildSculptedTorsoGeometry(length: number, ribRad: number, girthScale: number): THREE.BufferGeometry {
  // Smooth 14-station anatomical profile from tail rump (-0.50) to chest brisket (+0.50)
  // Integrated shoulder blades/withers, barrel ribcage, lumbar tuck, pelvic hip/haunch, and rounded brisket (no separate spheres!)
  const stations: Array<{ z: number; rx: number; ry: number; yOff: number; flankBulge: number }> = [
    { z: -0.50, rx: 0.00, ry: 0.00, yOff: 0.02, flankBulge: 0.0 }, // closed rump pole
    { z: -0.48, rx: 0.28, ry: 0.30, yOff: 0.03, flankBulge: 0.01 },
    { z: -0.43, rx: 0.62, ry: 0.66, yOff: 0.05, flankBulge: 0.05 },
    { z: -0.36, rx: 0.85, ry: 0.88, yOff: 0.06, flankBulge: 0.12 },
    { z: -0.29, rx: 0.91, ry: 0.93, yOff: 0.05, flankBulge: 0.14 }, // pelvic hip / haunch
    { z: -0.20, rx: 0.87, ry: 0.86, yOff: 0.01, flankBulge: 0.05 },
    { z: -0.09, rx: 0.88, ry: 0.92, yOff: -0.01, flankBulge: 0.0 }, // lumbar tuck
    { z:  0.04, rx: 0.98, ry: 1.04, yOff: -0.02, flankBulge: 0.0 }, // deep barrel ribcage
    { z:  0.17, rx: 0.96, ry: 1.03, yOff: -0.01, flankBulge: 0.04 },
    { z:  0.27, rx: 0.90, ry: 0.97, yOff: 0.05, flankBulge: 0.13 }, // shoulder blades / withers
    { z:  0.35, rx: 0.81, ry: 0.89, yOff: 0.06, flankBulge: 0.10 },
    { z:  0.42, rx: 0.64, ry: 0.72, yOff: 0.05, flankBulge: 0.05 }, // muscular chest front
    { z:  0.47, rx: 0.36, ry: 0.42, yOff: 0.03, flankBulge: 0.01 }, // rounded brisket
    { z:  0.50, rx: 0.00, ry: 0.00, yOff: 0.02, flankBulge: 0.0 }, // closed brisket pole
  ];

  const radialSegs = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const zPos = st.z * length;
    const vCoord = st.z + 0.5;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const spineFactor = sinT > 0.55 ? 1.0 - (sinT - 0.55) * 0.16 : 1.0;
      const bellyFlatten = sinT < -0.55 ? 0.93 : 1.0;
      const sideMuscle = 1.0 + st.flankBulge * Math.pow(Math.abs(cosT), 1.6);

      const x = cosT * st.rx * ribRad * girthScale * spineFactor * sideMuscle;
      const y = sinT * st.ry * ribRad * bellyFlatten + st.yOff * ribRad * 1.1;
      positions.push(x, y, zPos);
      uvs.push(u, vCoord);
    }
  }

  const stride = radialSegs + 1;
  // Outward-facing CCW winding: (b - a) x (c - a) points strictly OUTWARD!
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Signed-volume sanity guarantee: if volume < 0, flip every triangle winding
  let signedVol = 0;
  for (let k = 0; k < indices.length; k += 3) {
    const i0 = indices[k] * 3;
    const i1 = indices[k + 1] * 3;
    const i2 = indices[k + 2] * 3;
    const ax = positions[i0], ay = positions[i0 + 1], az = positions[i0 + 2];
    const bx = positions[i1], by = positions[i1 + 1], bz = positions[i1 + 2];
    const cx = positions[i2], cy = positions[i2 + 1], cz = positions[i2 + 2];
    signedVol +=
      ax * (by * cz - bz * cy) +
      ay * (bz * cx - bx * cz) +
      az * (bx * cy - by * cx);
  }
  if (signedVol < 0) {
    for (let k = 0; k < indices.length; k += 3) {
      const tmp = indices[k + 1];
      indices[k + 1] = indices[k + 2];
      indices[k + 2] = tmp;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Stitch seam & pole normals so there is ZERO shading crease along theta=0 or pinches at poles
  const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < stations.length; i++) {
    if (i === 0) {
      for (let j = 0; j <= radialSegs; j++) norm.setXYZ(i * stride + j, 0, 0, -1);
    } else if (i === stations.length - 1) {
      for (let j = 0; j <= radialSegs; j++) norm.setXYZ(i * stride + j, 0, 0, 1);
    } else {
      const a = i * stride;
      const b = i * stride + radialSegs;
      const nx = norm.getX(a) + norm.getX(b);
      const ny = norm.getY(a) + norm.getY(b);
      const nz = norm.getZ(a) + norm.getZ(b);
      const len = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(a, nx / len, ny / len, nz / len);
      norm.setXYZ(b, nx / len, ny / len, nz / len);
    }
  }
  norm.needsUpdate = true;
  return geo;
}

// High-resolution flush procedural CanvasTexture per goat (zero protruding patch spheres!)
function makeUniqueCoatTexture(
  coat: GoatCoatFamily,
  baseHex: string,
  secondaryHex: string,
  seed: number,
  registerTex: (t: THREE.CanvasTexture | null) => THREE.CanvasTexture | null
): THREE.CanvasTexture | null {
  return registerTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        const rng = seededRandom(seed);
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, s, s);

        // Soft organic fur grain strokes
        for (let i = 0; i < 360; i++) {
          ctx.fillStyle =
            i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
          const gx = rng() * s;
          const gy = rng() * s;
          ctx.fillRect(gx, gy, 2 + rng() * 4, 8 + rng() * 14);
        }

        // Helper to draw seamless wrapped ellipses across UV horizontal seam (u=0/1)
        const drawWrappedEllipse = (cx: number, cy: number, rx: number, ry: number, rot: number) => {
          for (const ox of [-s, 0, s]) {
            ctx.save();
            ctx.translate(cx + ox, cy);
            ctx.rotate(rot);
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        };

        if (coat === 'spotted') {
          ctx.fillStyle = secondaryHex;
          const spotCount = 14 + Math.floor(rng() * 14);
          for (let i = 0; i < spotCount; i++) {
            drawWrappedEllipse(
              rng() * s,
              (0.1 + rng() * 0.8) * s,
              10 + rng() * 20,
              8 + rng() * 16,
              rng() * Math.PI
            );
          }
        } else if (coat === 'patched') {
          ctx.fillStyle = secondaryHex;
          const patchCount = 4 + Math.floor(rng() * 4);
          for (let i = 0; i < patchCount; i++) {
            drawWrappedEllipse(
              rng() * s,
              (0.14 + rng() * 0.72) * s,
              28 + rng() * 38,
              24 + rng() * 32,
              rng() * Math.PI
            );
          }
        }

        // Subtle anatomical dorsal ridge & underside warmth gradient
        const grad = ctx.createLinearGradient(0, 0, s, 0);
        grad.addColorStop(0.0, 'rgba(0,0,0,0.05)');
        grad.addColorStop(0.25, 'rgba(255,255,255,0.06)'); // top spine sheen
        grad.addColorStop(0.5, 'rgba(0,0,0,0.05)');
        grad.addColorStop(0.75, 'rgba(0,0,0,0.08)'); // soft underbelly shadow
        grad.addColorStop(1.0, 'rgba(0,0,0,0.05)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, s, s);
      },
      1,
      1
    )
  );
}

function buildSculptedGoat(
  app: GoatAppearance,
  registerTex: (t: THREE.CanvasTexture | null) => THREE.CanvasTexture | null,
  sharedMats: {
    hoof: THREE.Material;
    hornLight: THREE.Material;
    hornDark: THREE.Material;
    innerEar: THREE.Material;
    eyeWhite: THREE.Material;
    eyePupil: THREE.Material;
    nose: THREE.Material;
    udder: THREE.Material;
  }
) {
  const coatTex = makeUniqueCoatTexture(
    app.coat,
    app.baseHex,
    app.secondaryHex,
    app.spotSeed,
    registerTex
  );
  const bodyRoughness = app.coat === 'glossy-black' ? 0.56 : 0.78;
  const bodyMat = makeMat(app.baseHex, bodyRoughness, app.coat === 'glossy-black' ? 0.08 : 0.03, {
    side: THREE.FrontSide,
    ...(coatTex ? { map: coatTex } : {}),
  });
  const accMat = makeMat(app.secondaryHex, 0.8, 0.02, { side: THREE.FrontSide });
  const hornMat = app.coat === 'glossy-black' || app.coat === 'dark-brown' ? sharedMats.hornDark : sharedMats.hornLight;

  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();

  const isKid = app.age === 'kid';
  const isJuv = app.age === 'juvenile';
  const torsoLen = (isKid ? 0.50 : isJuv ? 0.64 : 0.76) * app.lenScale;
  const ribRad = (isKid ? 0.145 : isJuv ? 0.18 : app.isBuck ? 0.228 : 0.206) * app.girthScale;
  const upperLen = isKid ? 0.18 : isJuv ? 0.22 : app.isBuck ? 0.27 : 0.245;
  const lowerLen = isKid ? 0.18 : isJuv ? 0.22 : app.isBuck ? 0.255 : 0.235;
  const standBodyY = upperLen + lowerLen + 0.04;
  const restBodyY = ribRad * 0.78 + 0.02;

  bodyRoot.position.y = standBodyY;
  group.add(bodyRoot);

  // 1. Single Continuous, Solid Sculpted Torso (with integrated shoulder/hip/chest & flush UV coat texture!)
  const torsoMesh = new THREE.Mesh(
    buildSculptedTorsoGeometry(torsoLen, ribRad, app.girthScale),
    bodyMat
  );
  torsoMesh.name = 'Goat_SolidTorso';
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyRoot.add(torsoMesh);

  // Distinct udder on nursing mother does
  if (app.isMother) {
    const udder = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), sharedMats.udder);
    udder.scale.set(0.95, 0.82, 1.05);
    udder.position.set(0, -ribRad * 0.76, -torsoLen * 0.22);
    bodyRoot.add(udder);
    for (const tx of [-0.032, 0.032]) {
      const teat = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.045, 6), sharedMats.udder);
      teat.position.set(tx, -ribRad * 0.76 - 0.068, -torsoLen * 0.22);
      bodyRoot.add(teat);
    }
  }

  // 2. Arched Muscular Neck & Sculpted Wedge Head
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, ribRad * 0.35, torsoLen * 0.36);
  bodyRoot.add(neckPivot);

  const neckLen = (isKid ? 0.22 : isJuv ? 0.28 : app.isBuck ? 0.34 : 0.31) * app.neckScale;
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, -0.04),
    new THREE.Vector3(0, neckLen * 0.48, neckLen * 0.14),
    new THREE.Vector3(0, neckLen * 0.96, neckLen * 0.34),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 10, isKid ? 0.082 : app.isBuck ? 0.128 : 0.104, 10, false);
  neckGeo.scale(0.84, 1.0, 1.08);
  const neckMesh = new THREE.Mesh(neckGeo, bodyMat);
  neckMesh.castShadow = true;
  neckPivot.add(neckMesh);

  // Subtle throat crest & buck neck ruff
  if (app.isBuck) {
    const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 8), accMat);
    ruff.position.set(0, neckLen * 0.25, neckLen * 0.28);
    ruff.rotation.x = Math.PI + 0.5;
    neckPivot.add(ruff);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, neckLen * 0.98, neckLen * 0.34);
  neckPivot.add(headPivot);

  // Cranium dome + sloping brow bridge
  const headScale = isKid ? 0.86 : isJuv ? 0.94 : app.isBuck ? 1.08 : 1.0;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.128 * headScale, 14, 12), bodyMat);
  cranium.scale.set(0.86, 0.94, 1.12);
  cranium.position.set(0, 0.02, 0.02);
  cranium.castShadow = true;
  headPivot.add(cranium);

  // Forehead blaze accent for white/spotted/patched goats
  if (app.coat === 'patched' || app.coat === 'spotted') {
    const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.052 * headScale, 0.045 * headScale, 0.14 * headScale), accMat);
    blaze.position.set(0, 0.055 * headScale, 0.095 * headScale);
    blaze.rotation.x = 0.42;
    headPivot.add(blaze);
  }

  // Distinct tapered snout / muzzle bridge
  const snoutGeo = new THREE.CylinderGeometry(0.046 * headScale, 0.088 * headScale, 0.175 * headScale, 10);
  snoutGeo.rotateX(Math.PI / 2 + 0.34);
  const snout = new THREE.Mesh(snoutGeo, bodyMat);
  snout.position.set(0, -0.026 * headScale, 0.142 * headScale);
  snout.castShadow = true;
  headPivot.add(snout);

  // Cheeks
  for (const side of [1, -1] as const) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.058 * headScale, 8, 8), bodyMat);
    cheek.scale.set(0.75, 0.85, 1.05);
    cheek.position.set(side * 0.056 * headScale, -0.01 * headScale, 0.07 * headScale);
    headPivot.add(cheek);
  }

  // Lower jaw pivot (animates gently when chewing or sipping!)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.045 * headScale, 0.065 * headScale);
  const jawMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.07 * headScale, 0.036 * headScale, 0.135 * headScale),
    bodyMat
  );
  jawMesh.position.set(0, -0.015 * headScale, 0.065 * headScale);
  jawMesh.rotation.x = 0.18;
  jawPivot.add(jawMesh);

  // Goatee beard attached to lower jaw
  if (app.beardLen > 0.01) {
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.034 * headScale, app.beardLen, 7),
      app.coat === 'patched' ? bodyMat : accMat
    );
    beard.position.set(0, -0.045 * headScale - app.beardLen * 0.42, 0.11 * headScale);
    beard.rotation.x = Math.PI + 0.2;
    jawPivot.add(beard);
  }
  headPivot.add(jawPivot);

  // Muzzle tip & distinct nostrils
  const nosePad = new THREE.Mesh(new THREE.SphereGeometry(0.036 * headScale, 10, 8), sharedMats.nose);
  nosePad.scale.set(1.18, 0.82, 0.78);
  nosePad.position.set(0, -0.056 * headScale, 0.22 * headScale);
  headPivot.add(nosePad);

  // Expressive eyes (sclera rim + rectangular-looking goat pupil + subtle brow ridge)
  for (const side of [1, -1] as const) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.026 * headScale, 10, 8), sharedMats.eyeWhite);
    sclera.position.set(side * 0.078 * headScale, 0.034 * headScale, 0.078 * headScale);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.017 * headScale, 8, 8), sharedMats.eyePupil);
    pupil.scale.set(1.0, 0.72, 1.0);
    pupil.position.set(side * 0.091 * headScale, 0.034 * headScale, 0.089 * headScale);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.024 * headScale, 0.016 * headScale, 0.058 * headScale), bodyMat);
    brow.position.set(side * 0.08 * headScale, 0.062 * headScale, 0.078 * headScale);
    brow.rotation.set(0.18, side * 0.25, -side * 0.18);
    headPivot.add(sclera, pupil, brow);
  }

  // Detailed cupped ears with varied length & droop angle
  const buildEar = (side: 1 | -1) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.078 * headScale, 0.07 * headScale, -0.022 * headScale);
    piv.rotation.set(0.12, side * 0.22, -side * app.earDroop);
    const el = app.earLen * headScale;
    const outerGeo = new THREE.SphereGeometry(0.044 * headScale, 8, 8);
    outerGeo.scale(0.62, el / (0.088 * headScale), 0.34);
    const outer = new THREE.Mesh(outerGeo, bodyMat);
    outer.position.set(side * 0.025 * headScale, el * 0.36, 0);
    outer.castShadow = true;
    const innerGeo = new THREE.SphereGeometry(0.03 * headScale, 7, 7);
    innerGeo.scale(0.54, (el * 0.74) / (0.06 * headScale), 0.2);
    const inner = new THREE.Mesh(innerGeo, sharedMats.innerEar);
    inner.position.set(side * 0.025 * headScale, el * 0.35, 0.014 * headScale);
    piv.add(outer, inner);
    return piv;
  };
  const earL = buildEar(1);
  const earR = buildEar(-1);
  headPivot.add(earL, earR);

  // Varied Horn Shapes
  if (app.hornStyle !== 'none') {
    for (const side of [1, -1] as const) {
      const hl = app.hornLen;
      let curve: THREE.CatmullRomCurve3;
      let rad = 0.016 * headScale;
      if (app.hornStyle === 'bud') {
        curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(side * 0.012, 0.038, -0.014),
        ]);
        rad = 0.013 * headScale;
      } else if (app.hornStyle === 'short-curve') {
        curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(side * 0.022 * hl, 0.075 * hl, -0.02 * hl),
          new THREE.Vector3(side * 0.044 * hl, 0.115 * hl, -0.08 * hl),
        ]);
      } else if (app.hornStyle === 'spiral') {
        curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(side * 0.042 * hl, 0.105 * hl, -0.03 * hl),
          new THREE.Vector3(side * 0.11 * hl, 0.165 * hl, -0.09 * hl),
          new THREE.Vector3(side * 0.14 * hl, 0.13 * hl, -0.17 * hl),
        ]);
        rad = 0.02 * headScale;
      } else {
        // scimitar sweep
        curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(side * 0.026 * hl, 0.11 * hl, -0.04 * hl),
          new THREE.Vector3(side * 0.068 * hl, 0.195 * hl, -0.145 * hl),
          new THREE.Vector3(side * 0.082 * hl, 0.17 * hl, -0.24 * hl),
        ]);
        rad = 0.019 * headScale;
      }
      const hGeo = new THREE.TubeGeometry(curve, 10, rad, 7, false);
      const horn = new THREE.Mesh(hGeo, hornMat);
      horn.position.set(side * 0.042 * headScale, 0.095 * headScale, -0.005 * headScale);
      headPivot.add(horn);
    }
  }

  // 3. Detailed Arched Small Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, ribRad * 0.42, -torsoLen * 0.44);
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.055 + app.tailCurl * 0.03, -0.055),
    new THREE.Vector3(0, 0.115 + app.tailCurl * 0.05, -0.075),
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 7, isKid ? 0.024 : 0.03, 6, false), bodyMat);
  const tailTuft = new THREE.Mesh(new THREE.ConeGeometry(isKid ? 0.026 : 0.034, 0.075, 6), accMat);
  tailTuft.position.set(0, 0.14 + app.tailCurl * 0.05, -0.075);
  tailTuft.rotation.x = -0.35;
  tailPivot.add(tailMesh, tailTuft);
  bodyRoot.add(tailPivot);

  // 4. Jointed Quadruped Legs with Knee/Hock Joints, Fetlocks & Split Cloven Hooves
  const buildLeg = (x: number, z: number, isFront: boolean): LegRig => {
    const hip = new THREE.Group();
    hip.position.set(x, -ribRad * 0.12, z);

    const upperGeo = new THREE.CylinderGeometry(
      isFront ? ribRad * 0.25 : ribRad * 0.30,
      ribRad * 0.17,
      upperLen,
      9
    );
    const upper = new THREE.Mesh(upperGeo, bodyMat);
    upper.position.y = -upperLen / 2;
    upper.castShadow = true;
    hip.add(upper);

    // Knee (front) or Hock (rear) pivot
    const knee = new THREE.Group();
    knee.position.set(0, -upperLen, 0);
    const jointBall = new THREE.Mesh(new THREE.SphereGeometry(ribRad * 0.175, 8, 7), bodyMat);
    knee.add(jointBall);

    const lowerGeo = new THREE.CylinderGeometry(ribRad * 0.155, ribRad * 0.125, lowerLen, 8);
    const lower = new THREE.Mesh(
      lowerGeo,
      app.coat === 'patched' && isFront ? accMat : bodyMat
    );
    lower.position.y = -lowerLen / 2;
    lower.castShadow = true;
    knee.add(lower);

    // Fetlock puff
    const fetlock = new THREE.Mesh(new THREE.SphereGeometry(ribRad * 0.135, 7, 6), bodyMat);
    fetlock.position.y = -lowerLen + 0.035;
    knee.add(fetlock);

    // Split cloven dark hooves (2 distinct toes!)
    for (const side of [-1, 1] as const) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.023, 0.048, 6), sharedMats.hoof);
      toe.scale.set(0.85, 1.0, 1.25);
      toe.position.set(side * 0.016, -lowerLen - 0.008, 0.012);
      knee.add(toe);
    }

    hip.add(knee);
    return { hip, knee, isFront };
  };

  const legX = ribRad * 0.56;
  const frontZ = torsoLen * 0.28;
  const backZ = -torsoLen * 0.28;
  const fl = buildLeg(legX, frontZ, true);
  const fr = buildLeg(-legX, frontZ, true);
  const bl = buildLeg(legX * 1.03, backZ, false);
  const br = buildLeg(-legX * 1.03, backZ, false);
  bodyRoot.add(fl.hip, fr.hip, bl.hip, br.hip);

  group.scale.setScalar(app.scale);
  return {
    group,
    bodyRoot,
    neckPivot,
    headPivot,
    jawPivot,
    tailPivot,
    earL,
    earR,
    legs: { fl, fr, bl, br },
    standBodyY,
    restBodyY,
  };
}

// Generate 100% unique appearance specs per goat index (zero duplicates!)
function generateUniqueGoatAppearance(
  idx: number,
  role: 'buck' | 'mother' | 'doe' | 'juvenile' | 'kid'
): GoatAppearance {
  const rng = seededRandom(5100 + idx * 997);
  const coatPool: GoatCoatFamily[] = [
    'glossy-black',
    'dark-brown',
    'tan',
    'white',
    'spotted',
    'patched',
  ];
  const coat = coatPool[(idx * 5 + Math.floor(rng() * 3)) % coatPool.length];

  const paletteMap: Record<GoatCoatFamily, Array<[string, string]>> = {
    'glossy-black': [
      ['#1A1D22', '#2E343D'],
      ['#212329', '#383C45'],
      ['#1E1C1B', '#3E3630'],
    ],
    'dark-brown': [
      ['#4A2E1E', '#6D4832'],
      ['#5A3623', '#7E5338'],
      ['#3F2B21', '#5D4031'],
    ],
    tan: [
      ['#B98B5A', '#DFBC8C'],
      ['#C89660', '#8C6239'],
      ['#A87D52', '#D4B082'],
    ],
    white: [
      ['#EFECE4', '#DAD3C6'],
      ['#E8E3D8', '#C9BFAE'],
      ['#F3F0E9', '#DDD6C7'],
    ],
    spotted: [
      ['#EAE4D8', '#2C2826'],
      ['#C79B6B', '#3C281D'],
      ['#2B2E35', '#EBE5D9'],
    ],
    patched: [
      ['#24262D', '#F0ECE3'],
      ['#6E452C', '#EDE6DA'],
      ['#EBE5D8', '#523421'],
    ],
  };

  const pairs = paletteMap[coat];
  const [baseHex, secondaryHex] = pairs[idx % pairs.length];

  const age: GoatAgeClass =
    role === 'kid' ? 'kid' : role === 'juvenile' ? 'juvenile' : 'adult';
  const isBuck = role === 'buck';
  const isMother = role === 'mother';

  const scale =
    role === 'kid'
      ? 0.62 + rng() * 0.14
      : role === 'juvenile'
        ? 0.80 + rng() * 0.10
        : role === 'buck'
          ? 1.08 + rng() * 0.11
          : 0.92 + rng() * 0.13;

  const hornStyle: GoatHornStyle =
    role === 'kid'
      ? rng() > 0.55
        ? 'bud'
        : 'none'
      : role === 'buck'
        ? rng() > 0.45
          ? 'spiral'
          : 'scimitar'
        : role === 'juvenile'
          ? rng() > 0.4
            ? 'short-curve'
            : 'bud'
          : rng() > 0.72
            ? 'none'
            : rng() > 0.45
              ? 'scimitar'
              : 'short-curve';

  const hornLen =
    hornStyle === 'none'
      ? 0
      : hornStyle === 'bud'
        ? 0.45
        : isBuck
          ? 1.15 + rng() * 0.42
          : 0.72 + rng() * 0.34;

  const beardLen = isBuck ? 0.11 + rng() * 0.06 : age === 'adult' && rng() > 0.45 ? 0.05 + rng() * 0.04 : 0;

  return {
    signature: `${coat}-${age}-${hornStyle}-${Math.round(scale * 100)}-${idx}`,
    age,
    coat,
    baseHex,
    secondaryHex,
    scale,
    lenScale: 0.92 + rng() * 0.18,
    girthScale: 0.92 + rng() * 0.18,
    neckScale: 0.92 + rng() * 0.18,
    earLen: 0.145 + rng() * 0.065,
    earDroop: 0.34 + rng() * 0.78, // varied perky-to-floppy angle!
    hornStyle,
    hornLen,
    isBuck,
    isMother,
    beardLen,
    tailCurl: rng(),
    spotSeed: 8000 + idx * 131,
  };
}

// =============================================================================
// DETAILED TROPICAL TREES (BRANCHING, LAYERED CANOPIES, PINNATE PALMS)
// =============================================================================
function buildFeatheredPalmFrond(
  length: number,
  droop: number,
  leafletCount: number,
  leafletLen: number
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, length * 0.24, length * 0.34),
    new THREE.Vector3(0, length * (0.14 - droop * 0.25), length * 0.72),
    new THREE.Vector3(0, -length * (0.16 + droop * 0.55), length),
  ]);
  const rachis = new THREE.TubeGeometry(curve, 9, 0.036, 5, false);
  parts.push(rachis);

  for (let i = 1; i <= leafletCount; i++) {
    const t = i / (leafletCount + 0.5);
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const taper = Math.sin(t * Math.PI * 0.92 + 0.16);
    const lLen = leafletLen * (0.45 + 0.65 * taper);
    for (const side of [-1, 1] as const) {
      const blade = new THREE.ConeGeometry(0.065 * (0.65 + 0.45 * taper), lLen, 4);
      blade.scale(0.85, 1.0, 0.2);
      blade.translate(0, lLen * 0.5, 0);
      // Angle outward + sweep forward + droop down naturally
      blade.rotateZ(side * (1.05 + 0.18 * t));
      blade.rotateX(0.38 + Math.atan2(-tan.y, tan.z) * 0.45 + t * 0.35);
      blade.translate(p.x, p.y, p.z);
      parts.push(blade);
    }
  }
  return safeMerge(parts);
}

// =============================================================================
// MAIN FACTORY: createMachaGoatFarm
// =============================================================================
export function createMachaGoatFarm(
  initialConfig: MachaGoatFarmConfig
): MachaGoatFarmController {
  const root = new THREE.Group();
  root.name = 'MachaGoatFarm_Root';

  const disposableTextures: THREE.Texture[] = [];
  const registerTex = (t: THREE.CanvasTexture | null) => {
    if (t) disposableTextures.push(t);
    return t;
  };

  // Procedural textures (zero external dependencies)
  const tinTex = registerTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#9EB4C8';
        ctx.fillRect(0, 0, s, s);
        const stripes = 14;
        const w = s / stripes;
        for (let i = 0; i < stripes; i++) {
          const g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
          g.addColorStop(0, '#859EB4');
          g.addColorStop(0.5, '#C7D8E8');
          g.addColorStop(1, '#7992A7');
          ctx.fillStyle = g;
          ctx.fillRect(i * w, 0, w, s);
        }
        ctx.fillStyle = 'rgba(65,85,105,0.12)';
        ctx.fillRect(0, s * 0.49, s, 3);
      },
      3,
      2
    )
  );

  const barkTex = registerTex(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#6D523B';
        ctx.fillRect(0, 0, s, s);
        const r = seededRandom(505);
        for (let i = 0; i < 65; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(48,34,22,0.38)' : 'rgba(138,108,78,0.28)';
          ctx.fillRect(r() * s, r() * s, 3 + r() * 7, 14 + r() * 28);
        }
      },
      1,
      2
    )
  );

  const woodSlatTex = registerTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#B88454';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 20; i++) {
          const y = (i / 20) * s;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(90,55,28,0.14)' : 'rgba(235,190,136,0.12)';
          ctx.fillRect(0, y, s, 3 + (i % 4));
        }
      },
      2,
      1
    )
  );

  const brickTex = registerTex(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#C9967F';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#A85842';
        for (let row = 0; row < 8; row++) {
          const y = row * 16;
          const off = (row % 2) * 16;
          for (let col = -1; col < 5; col++) {
            ctx.fillRect(col * 32 + off + 1, y + 1, 30, 14);
          }
        }
      },
      3,
      2
    )
  );

  const bambooWeaveTex = registerTex(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#CEB272';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < s; i += 16) {
          ctx.fillStyle = 'rgba(130,96,42,0.22)';
          ctx.fillRect(i, 0, 8, s);
          ctx.fillStyle = 'rgba(240,218,160,0.24)';
          ctx.fillRect(0, i, s, 6);
        }
      },
      2,
      2
    )
  );

  const thatchTex = registerTex(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#C99F47';
        ctx.fillRect(0, 0, s, s);
        const r = seededRandom(606);
        for (let i = 0; i < 180; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#DFBD66' : '#A98133';
          ctx.fillRect(r() * s, r() * s, 2 + r() * 3, 12 + r() * 20);
        }
      },
      3,
      2
    )
  );

  const dryYardTex = registerTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#C9AC7B';
        ctx.fillRect(0, 0, s, s);
        const rng = seededRandom(101);
        for (let i = 0; i < 240; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(165,130,82,0.22)' : 'rgba(220,198,150,0.22)';
          ctx.beginPath();
          ctx.arc(rng() * s, rng() * s, 3 + rng() * 14, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      4,
      4
    )
  );

  const wetMudTex = registerTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#5D4632';
        ctx.fillRect(0, 0, s, s);
        const rng = seededRandom(202);
        for (let i = 0; i < 190; i++) {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(72,88,96,0.34)' : 'rgba(65,45,28,0.38)';
          ctx.beginPath();
          ctx.arc(rng() * s, rng() * s, 6 + rng() * 20, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      4,
      4
    )
  );

  const tilledSoilTex = registerTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#6A4C35';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 14; i++) {
          const y = (i / 14) * s;
          ctx.fillStyle = i % 2 === 0 ? '#573D2A' : '#7D5C42';
          ctx.fillRect(0, y, s, s / 14);
        }
      },
      3,
      2
    )
  );

  const plaidLungiTex = registerTex(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#2B5B78';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#E6EEF2';
        for (let i = 0; i < s; i += 32) {
          ctx.fillRect(i, 0, 5, s);
          ctx.fillRect(0, i, s, 5);
        }
        ctx.fillStyle = '#D95D39';
        for (let i = 14; i < s; i += 32) {
          ctx.fillRect(i, 0, 4, s);
          ctx.fillRect(0, i, s, 4);
        }
      },
      2,
      1.2
    )
  );

  const meadowTex = registerTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#68AB4C';
        ctx.fillRect(0, 0, s, s);
        const rng = seededRandom(303);
        for (let i = 0; i < 180; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(84,148,58,0.28)' : 'rgba(130,192,84,0.25)';
          ctx.beginPath();
          ctx.arc(rng() * s, rng() * s, 8 + rng() * 26, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      9,
      9
    )
  );

  // Materials
  const yardMat = makeMat('#C9AC7B', 0.92, 0.02, dryYardTex ? { map: dryYardTex } : {});
  const wastePitMat = makeMat('#8D7452', 0.9, 0.02);
  const slatMat = makeMat('#C48F59', 0.86, 0.03, woodSlatTex ? { map: woodSlatTex } : {});
  const timberMat = makeMat('#7E5535', 0.88, 0.03);
  const barkMat = makeMat('#6D523B', 0.92, 0.02, barkTex ? { map: barkTex } : {});
  const bambooMat = makeMat('#C9B46B', 0.82, 0.03);
  const concreteMat = makeMat('#BFC4C8', 0.9, 0.04);
  const tinRoofMat = makeMat('#A9C0D4', 0.68, 0.14, tinTex ? { map: tinTex } : {});
  const tinRustMat = makeMat('#A96A52', 0.78, 0.1, tinTex ? { map: tinTex } : {});
  const tinTealMat = makeMat('#6F999E', 0.74, 0.12, tinTex ? { map: tinTex } : {});
  const brickMat = makeMat('#C2745D', 0.88, 0.02, brickTex ? { map: brickTex } : {});
  const beraMat = makeMat('#CEB272', 0.88, 0.02, bambooWeaveTex ? { map: bambooWeaveTex } : {});
  const ridgeMat = makeMat('#5D748A', 0.68, 0.18);
  const troughMat = makeMat('#D9D4C8', 0.74, 0.05);
  const choppedGrassMat = makeMat('#4FAE3A', 0.88, 0.02);
  const soilMat = makeMat('#6A4C35', 0.92, 0.02, tilledSoilTex ? { map: tilledSoilTex } : {});
  const strawMat = makeMat('#C99F47', 0.92, 0.02, thatchTex ? { map: thatchTex } : {});
  const strawBrightMat = makeMat('#E0BE61', 0.9, 0.02);
  const puddleMat = makeMat('#7BAAC4', 0.12, 0.2, {
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const pondWaterMat = makeMat('#3B9CC2', 0.22, 0.14, {
    transparent: true,
    opacity: 0.9,
  });
  const skyDomeMat = new THREE.MeshBasicMaterial({
    color: '#72C2EE',
    side: THREE.BackSide,
    depthWrite: false,
  });
  const cloudMat = new THREE.MeshBasicMaterial({
    color: '#FFFFFF',
    transparent: true,
    opacity: 0.92,
  });
  const rainMat = new THREE.MeshBasicMaterial({
    color: '#DDF2FF',
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  // Shared anatomical goat detail materials
  const goatSharedMats = {
    hoof: makeMat('#1C1A18', 0.62, 0.08),
    hornLight: makeMat('#D2C3A3', 0.7, 0.05),
    hornDark: makeMat('#54483D', 0.68, 0.08),
    innerEar: makeMat('#CA928B', 0.86, 0.02),
    eyeWhite: makeMat('#F2EDE2', 0.45, 0.02),
    eyePupil: makeMat('#111214', 0.2, 0.1),
    nose: makeMat('#392F2E', 0.58, 0.04),
    udder: makeMat('#D69D94', 0.84, 0.02),
  };

  // =========================================================================
  // SKY DOME & CLOUDS
  // =========================================================================
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(148, 28, 18), skyDomeMat);
  skyDome.name = 'Sky_Dome';
  root.add(skyDome);

  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'Sky_Clouds';
  const cloudConfigs = [
    { x: -34, y: 26, z: -48, s: 1.5 },
    { x: 6, y: 31, z: -56, s: 1.9 },
    { x: 38, y: 24, z: -42, s: 1.35 },
    { x: -16, y: 29, z: 46, s: 1.5 },
    { x: 26, y: 27, z: 38, s: 1.2 },
    { x: -50, y: 23, z: -10, s: 1.4 },
    { x: 52, y: 25, z: -12, s: 1.3 },
  ];
  for (const c of cloudConfigs) {
    const cg = new THREE.Group();
    const parts: THREE.BufferGeometry[] = [];
    for (const [bx, by, bz, br] of [
      [0, 0, 0, 2.8],
      [-2.3, -0.35, 0.3, 2.0],
      [2.4, -0.45, -0.2, 2.1],
      [0.8, 1.0, 0.2, 1.8],
      [-1.0, 0.7, -0.3, 1.6],
    ]) {
      const sp = new THREE.SphereGeometry(br, 10, 8);
      sp.scale(1.25, 0.68, 0.9);
      sp.translate(bx, by, bz);
      parts.push(sp);
    }
    cg.add(new THREE.Mesh(safeMerge(parts), cloudMat));
    cg.position.set(c.x, c.y, c.z);
    cg.scale.setScalar(c.s);
    cloudGroup.add(cg);
  }
  root.add(cloudGroup);

  // =========================================================================
  // BASE TERRAIN & IRREGULAR MULTI-STAGE AGRICULTURAL PLOTS (NO SQUARE GRID!)
  // =========================================================================
  const meadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(115, 48),
    makeMat('#68AB4C', 0.94, 0.01, meadowTex ? { map: meadowTex } : {})
  );
  meadowPlane.rotation.x = -Math.PI / 2;
  meadowPlane.position.y = -0.02;
  meadowPlane.receiveShadow = true;
  meadowPlane.name = 'Rural_MeadowBase';
  root.add(meadowPlane);

  const agriGroup = new THREE.Group();
  agriGroup.name = 'Irregular_AgriPlots';
  root.add(agriGroup);

  // Generate jittered organic plot grid vertices -> true irregular quads separated by raised earthen dividers (aal)
  const fieldRng = seededRandom(888);
  const cols = 10;
  const rows = 9;
  const spanX = 164;
  const spanZ = 152;
  const gridPts: Array<Array<{ x: number; z: number }>> = [];
  for (let r = 0; r <= rows; r++) {
    const rowArr: Array<{ x: number; z: number }> = [];
    for (let c = 0; c <= cols; c++) {
      const bx = -spanX / 2 + (c / cols) * spanX;
      const bz = -spanZ / 2 + (r / rows) * spanZ;
      // Stronger jitter inside interior vertices for organic non-rectangular plot boundaries
      const edgeX = c === 0 || c === cols ? 0 : 1;
      const edgeZ = r === 0 || r === rows ? 0 : 1;
      rowArr.push({
        x: bx + (fieldRng() - 0.5) * 9.5 * edgeX,
        z: bz + (fieldRng() - 0.5) * 8.6 * edgeZ,
      });
    }
    gridPts.push(rowArr);
  }

  type CropPlotType =
    | 'rice-seedling'
    | 'rice-mid'
    | 'rice-harvest'
    | 'corn-mid'
    | 'corn-mature'
    | 'veg-cabbage'
    | 'veg-trellis';

  const plotFloorMats: Record<CropPlotType, THREE.Material> = {
    'rice-seedling': makeMat('#6DA094', 0.28, 0.08), // shallow reflective paddy water sheen
    'rice-mid': makeMat('#4D8C34', 0.88, 0.02),
    'rice-harvest': makeMat('#9E9A42', 0.88, 0.02),
    'corn-mid': makeMat('#6A4D35', 0.92, 0.01, tilledSoilTex ? { map: tilledSoilTex } : {}),
    'corn-mature': makeMat('#5D432E', 0.92, 0.01, tilledSoilTex ? { map: tilledSoilTex } : {}),
    'veg-cabbage': makeMat('#634732', 0.92, 0.01, tilledSoilTex ? { map: tilledSoilTex } : {}),
    'veg-trellis': makeMat('#5D432F', 0.92, 0.01),
  };

  const aalMat = makeMat('#8B7146', 0.94, 0.01);

  // Collectors for high-performance InstancedMesh 3D crops across all irregular plots
  const cropMatrices: Record<CropPlotType, Array<{ pos: THREE.Vector3; rotY: number; scale: number }>> = {
    'rice-seedling': [],
    'rice-mid': [],
    'rice-harvest': [],
    'corn-mid': [],
    'corn-mature': [],
    'veg-cabbage': [],
    'veg-trellis': [],
  };

  // Point-in-convex-quad check using cross products
  const pointInQuad = (
    px: number,
    pz: number,
    q: Array<{ x: number; z: number }>
  ): boolean => {
    let pos = 0;
    let neg = 0;
    for (let i = 0; i < 4; i++) {
      const a = q[i];
      const b = q[(i + 1) % 4];
      const cross = (b.x - a.x) * (pz - a.z) - (b.z - a.z) * (px - a.x);
      if (cross >= 0) pos++;
      else neg++;
    }
    return pos === 4 || neg === 4;
  };

  // Reserve clear footprint around central hero Macha shed, Napier field, pond, and village house cluster
  const isInsideHeroZone = (cx: number, cz: number): boolean => {
    if (cx > -27 && cx < 25 && cz > -29 && cz < 11.5) return true;
    return false;
  };

  const cropTypes: CropPlotType[] = [
    'rice-seedling',
    'rice-mid',
    'rice-harvest',
    'corn-mid',
    'corn-mature',
    'veg-cabbage',
    'veg-trellis',
  ];

  // Collect raised earthen divider (aal) segments
  const aalGeos: THREE.BufferGeometry[] = [];
  const pushAal = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const g = new THREE.BoxGeometry(0.68, 0.28, len + 0.35);
    g.rotateY(Math.atan2(dx, dz));
    g.translate((x1 + x2) / 2, 0.09, (z1 + z2) / 2);
    aalGeos.push(g);
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const rawQuad = [
        gridPts[r][c],
        gridPts[r][c + 1],
        gridPts[r + 1][c + 1],
        gridPts[r + 1][c],
      ];
      const cx = (rawQuad[0].x + rawQuad[1].x + rawQuad[2].x + rawQuad[3].x) / 4;
      const cz = (rawQuad[0].z + rawQuad[1].z + rawQuad[2].z + rawQuad[3].z) / 4;
      if (isInsideHeroZone(cx, cz)) continue;

      // Inset each irregular quad slightly so earthen divider (aal) forms a crisp raised seam
      const quad = rawQuad.map((p) => ({
        x: cx + (p.x - cx) * 0.94,
        z: cz + (p.z - cz) * 0.94,
      }));

      // Pick varied crop + growth stage based on position so fields look rich & authentic
      const cType = cropTypes[Math.floor(fieldRng() * cropTypes.length)];
      const shape = new THREE.Shape();
      // Shape is in XY, rotated -PI/2 around X -> Y maps to -Z
      shape.moveTo(quad[0].x, -quad[0].z);
      shape.lineTo(quad[1].x, -quad[1].z);
      shape.lineTo(quad[2].x, -quad[2].z);
      shape.lineTo(quad[3].x, -quad[3].z);
      shape.closePath();

      const plotGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
      plotGeo.rotateX(-Math.PI / 2);
      const plotMesh = new THREE.Mesh(plotGeo, plotFloorMats[cType]);
      plotMesh.position.y = cType === 'rice-seedling' ? -0.01 : 0.0;
      plotMesh.receiveShadow = true;
      agriGroup.add(plotMesh);

      // Build raised earthen aal around plot perimeter
      for (let i = 0; i < 4; i++) {
        pushAal(rawQuad[i].x, rawQuad[i].z, rawQuad[(i + 1) % 4].x, rawQuad[(i + 1) % 4].z);
      }

      // Compute bounding box of quad and populate genuine 3D crops along plot-aligned angle!
      const minX = Math.min(...quad.map((p) => p.x));
      const maxX = Math.max(...quad.map((p) => p.x));
      const minZ = Math.min(...quad.map((p) => p.z));
      const maxZ = Math.max(...quad.map((p) => p.z));

      // Keep crop density balanced for smooth 60fps WebGL performance while looking lush & packed
      const isClose = Math.hypot(cx, cz) < 58;
      const step =
        cType === 'veg-trellis'
          ? isClose ? 3.8 : 5.2
          : cType.startsWith('corn')
            ? isClose ? 2.5 : 3.8
            : isClose ? 2.4 : 3.9;

      for (let px = minX + 1.0; px <= maxX - 1.0; px += step) {
        for (let pz = minZ + 1.0; pz <= maxZ - 1.0; pz += step) {
          const jx = px + (fieldRng() - 0.5) * step * 0.42;
          const jz = pz + (fieldRng() - 0.5) * step * 0.42;
          if (!pointInQuad(jx, jz, quad)) continue;
          cropMatrices[cType].push({
            pos: new THREE.Vector3(jx, 0.05, jz),
            rotY: fieldRng() * Math.PI * 2,
            scale: 0.84 + fieldRng() * 0.34,
          });
        }
      }
    }
  }

  if (aalGeos.length > 0) {
    const aalMesh = new THREE.Mesh(safeMerge(aalGeos), aalMat);
    aalMesh.receiveShadow = true;
    aalMesh.name = 'Field_EarthenDividers_Aal';
    agriGroup.add(aalMesh);
  }

  // Helper to instantiate merged crop geometry across plot list
  const buildCropInst = (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    items: Array<{ pos: THREE.Vector3; rotY: number; scale: number }>,
    castShadow = false
  ) => {
    if (items.length === 0) {
      geo.dispose();
      return null;
    }
    const inst = new THREE.InstancedMesh(geo, mat, items.length);
    inst.name = name;
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    const d = new THREE.Object3D();
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      d.position.copy(it.pos);
      d.rotation.set(0, it.rotY, 0);
      d.scale.setScalar(it.scale);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    agriGroup.add(inst);
    return inst;
  };

  // --- Rice Stage 1: Fresh bright-green seedlings ---
  const seedParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.ConeGeometry(0.11, 0.58, 4);
    b.scale(0.55, 1.0, 0.25);
    b.translate(0, 0.29, 0);
    b.rotateZ(0.28);
    b.rotateY((i / 4) * Math.PI * 2);
    b.translate((i % 2 === 0 ? 0.25 : -0.25), 0, (i < 2 ? 0.22 : -0.22));
    seedParts.push(b);
  }
  buildCropInst(
    'Crop_RiceSeedlings',
    safeMerge(seedParts),
    makeMat('#7BD84D', 0.78, 0.02),
    cropMatrices['rice-seedling']
  );

  // --- Rice Stage 2: Mid-growth lush emerald rice tufts ---
  const midRiceParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.ConeGeometry(0.22, 1.05, 4);
    b.scale(0.7, 1.0, 0.25);
    b.translate(0, 0.52, 0);
    b.rotateZ(0.42);
    b.rotateY((i / 6) * Math.PI * 2);
    midRiceParts.push(b);
  }
  buildCropInst(
    'Crop_RiceMid',
    safeMerge(midRiceParts),
    makeMat('#4CB43A', 0.82, 0.02),
    cropMatrices['rice-mid']
  );

  // --- Rice Stage 3: Golden-green harvest-ready drooping panicles ---
  const harvStemParts: THREE.BufferGeometry[] = [];
  const harvGrainParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const s = new THREE.ConeGeometry(0.24, 1.18, 4);
    s.scale(0.65, 1.0, 0.28);
    s.translate(0, 0.58, 0);
    s.rotateZ(0.48);
    s.rotateY(ang);
    harvStemParts.push(s);

    const g = new THREE.SphereGeometry(0.2, 6, 5);
    g.scale(0.65, 1.45, 0.55);
    g.rotateZ(0.78);
    g.translate(0.44, 0.92, 0);
    g.rotateY(ang);
    harvGrainParts.push(g);
  }
  buildCropInst(
    'Crop_RiceHarvestStalks',
    safeMerge(harvStemParts),
    makeMat('#A8BD40', 0.82, 0.02),
    cropMatrices['rice-harvest']
  );
  buildCropInst(
    'Crop_RiceHarvestPanicles',
    safeMerge(harvGrainParts),
    makeMat('#E3BE49', 0.78, 0.03),
    cropMatrices['rice-harvest']
  );

  // --- Cornfield Stage 1 & 2: Segmented tall corn stalks + broad leaves + golden cobs/tassels ---
  const buildCornCluster = (height: number, withCobs: boolean) => {
    const gParts: THREE.BufferGeometry[] = [];
    const cobParts: THREE.BufferGeometry[] = [];
    for (const [ox, oz] of [[0, 0], [0.55, 0.2], [-0.45, -0.3]]) {
      const stalk = new THREE.CylinderGeometry(0.055, 0.085, height, 6);
      stalk.translate(ox, height / 2, oz);
      gParts.push(stalk);
      for (let l = 0; l < 4; l++) {
        const lf = new THREE.ConeGeometry(0.18, 0.85, 4);
        lf.scale(0.6, 1.0, 0.18);
        lf.translate(0, 0.42, 0);
        lf.rotateZ(1.05);
        lf.rotateY((l / 4) * Math.PI * 2 + ox);
        lf.translate(ox, height * (0.35 + l * 0.15), oz);
        gParts.push(lf);
      }
      if (withCobs) {
        const cob = new THREE.CylinderGeometry(0.055, 0.075, 0.3, 6);
        cob.rotateZ(0.4);
        cob.translate(ox + 0.12, height * 0.56, oz);
        cobParts.push(cob);
        const tassel = new THREE.ConeGeometry(0.09, 0.28, 5);
        tassel.translate(ox, height + 0.14, oz);
        cobParts.push(tassel);
      }
    }
    return { gGeo: safeMerge(gParts), cobGeo: cobParts.length > 0 ? safeMerge(cobParts) : null };
  };
  const cornMid = buildCornCluster(1.55, false);
  buildCropInst(
    'Crop_CornMid',
    cornMid.gGeo,
    makeMat('#4C9C35', 0.82, 0.02),
    cropMatrices['corn-mid']
  );
  const cornMat = buildCornCluster(2.35, true);
  buildCropInst(
    'Crop_CornMatureStalks',
    cornMat.gGeo,
    makeMat('#5AA338', 0.82, 0.02),
    cropMatrices['corn-mature']
  );
  if (cornMat.cobGeo) {
    buildCropInst(
      'Crop_CornCobsTassels',
      cornMat.cobGeo,
      makeMat('#E6BC3F', 0.72, 0.04),
      cropMatrices['corn-mature']
    );
  }

  // --- Vegetable Plot 1: Layered rosette cabbages / leafy mounds ---
  const cabOuter: THREE.BufferGeometry[] = [];
  const cabCore: THREE.BufferGeometry[] = [];
  for (const [ox, oz] of [[-0.45, -0.32], [0.48, -0.32], [-0.45, 0.35], [0.48, 0.35]]) {
    const mound = new THREE.BoxGeometry(0.95, 0.18, 0.48);
    mound.translate(0, 0.06, oz);
    if (ox < 0) cabOuter.push(mound);
    else mound.dispose();

    const leaf = new THREE.DodecahedronGeometry(0.32, 0);
    leaf.scale(1.1, 0.56, 1.1);
    leaf.translate(ox, 0.2, oz);
    cabOuter.push(leaf);

    const heart = new THREE.SphereGeometry(0.18, 7, 6);
    heart.translate(ox, 0.26, oz);
    cabCore.push(heart);
  }
  buildCropInst(
    'Crop_VegCabbageOuter',
    safeMerge(cabOuter),
    makeMat('#3B8D3E', 0.84, 0.02),
    cropMatrices['veg-cabbage']
  );
  buildCropInst(
    'Crop_VegCabbageCore',
    safeMerge(cabCore),
    makeMat('#8DD66A', 0.78, 0.02),
    cropMatrices['veg-cabbage']
  );

  // --- Vegetable Plot 2: Bamboo A-frame trellis vines with bright yellow blooms & green gourds ---
  const trFrame: THREE.BufferGeometry[] = [];
  const trVine: THREE.BufferGeometry[] = [];
  const trGourd: THREE.BufferGeometry[] = [];
  for (const ox of [-0.7, 0.7]) {
    const p1 = new THREE.CylinderGeometry(0.04, 0.045, 1.75, 5);
    p1.rotateZ(-0.24);
    p1.translate(ox, 0.82, -0.25);
    const p2 = new THREE.CylinderGeometry(0.04, 0.045, 1.75, 5);
    p2.rotateZ(0.24);
    p2.translate(ox, 0.82, 0.25);
    trFrame.push(p1, p2);
  }
  const topPole = new THREE.CylinderGeometry(0.045, 0.045, 1.9, 5);
  topPole.rotateZ(Math.PI / 2);
  topPole.translate(0, 1.56, 0);
  trFrame.push(topPole);
  const vineCanopy = new THREE.BoxGeometry(1.75, 0.42, 0.85);
  vineCanopy.translate(0, 1.38, 0);
  trVine.push(vineCanopy);
  for (const gx of [-0.45, 0.35]) {
    const gourd = new THREE.SphereGeometry(0.14, 7, 6);
    gourd.scale(0.8, 1.45, 0.8);
    gourd.translate(gx, 1.08, 0.16);
    trGourd.push(gourd);
  }
  buildCropInst(
    'Crop_VegTrellisFrame',
    safeMerge(trFrame),
    bambooMat,
    cropMatrices['veg-trellis']
  );
  buildCropInst(
    'Crop_VegTrellisVines',
    safeMerge(trVine),
    makeMat('#4BA83B', 0.84, 0.02),
    cropMatrices['veg-trellis']
  );
  buildCropInst(
    'Crop_VegTrellisGourds',
    safeMerge(trGourd),
    makeMat('#E6C23D', 0.72, 0.03),
    cropMatrices['veg-trellis']
  );

  // Farmyard dirt / mud compound directly around shed & fodder zone
  const yardMesh = new THREE.Mesh(new THREE.PlaneGeometry(25.5, 17.5), yardMat);
  yardMesh.rotation.x = -Math.PI / 2;
  yardMesh.position.set(-2.5, 0.01, 1.0);
  yardMesh.receiveShadow = true;
  yardMesh.name = 'Farmyard_Ground';
  root.add(yardMesh);

  // Soft curved entrance path in front of shed ramp
  const pathMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 8.8), yardMat);
  pathMesh.rotation.x = -Math.PI / 2;
  pathMesh.position.set(3.4, 0.015, 7.6);
  pathMesh.receiveShadow = true;
  root.add(pathMesh);

  // Monsoon rain puddles
  const puddleGroup = new THREE.Group();
  puddleGroup.name = 'Monsoon_Puddles';
  for (const [px, pz, rx, rz] of [
    [-2.8, 0.2, 2.2, 1.3],
    [0.8, -0.5, 2.5, 1.5],
    [3.4, 0.4, 1.9, 1.2],
    [2.6, 4.9, 1.8, 0.95],
    [-1.4, 4.6, 2.1, 1.0],
    [-4.8, 4.1, 1.5, 0.85],
    [5.8, 2.2, 1.4, 0.8],
    [4.9, 5.1, 1.6, 0.85],
    [1.1, 5.2, 1.25, 0.72],
  ] as Array<[number, number, number, number]>) {
    const pGeo = new THREE.CircleGeometry(1, 18);
    pGeo.scale(rx, rz, 1);
    const p = new THREE.Mesh(pGeo, puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(px, 0.025, pz);
    puddleGroup.add(p);
  }
  puddleGroup.visible = false;
  root.add(puddleGroup);

  // =========================================================================
  // ZONE A: ELEVATED WOODEN "MACHA" GOAT SHED (Hero Structure)
  // =========================================================================
  const shedGroup = new THREE.Group();
  shedGroup.name = 'ZoneA_MachaShed';
  root.add(shedGroup);

  // Sloped concrete/earthen waste collection pit beneath shed
  const pitBase = new THREE.Mesh(
    new THREE.BoxGeometry(SHED_W + 0.4, 0.08, SHED_D + 0.35),
    wastePitMat
  );
  pitBase.position.set(0, 0.03, 0);
  pitBase.receiveShadow = true;
  pitBase.name = 'Shed_WastePit';
  shedGroup.add(pitBase);

  const curbMat = makeMat('#A8B0B5', 0.9, 0.03);
  for (const sz of [-SHED_HALF_D - 0.16, SHED_HALF_D + 0.16]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(SHED_W + 0.56, 0.14, 0.16), curbMat);
    curb.position.set(0, 0.06, sz);
    shedGroup.add(curb);
  }

  // 12 sturdy concrete-base + timber pillars lifting floor to y = 1.18m (~3.9 ft)
  for (const px of [-SHED_HALF_W + 0.2, -1.7, 1.7, SHED_HALF_W - 0.2]) {
    for (const pz of [-SHED_HALF_D + 0.2, 0, SHED_HALF_D - 0.2]) {
      const footing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), concreteMat);
      footing.position.set(px, 0.17, pz);
      footing.castShadow = true;
      footing.receiveShadow = true;
      shedGroup.add(footing);

      const postH = pz === 0 ? FLOOR_Y - 0.3 : 3.2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.105, postH, 8), concreteMat);
      post.position.set(px, 0.32 + postH / 2, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      shedGroup.add(post);

      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), timberMat);
      collar.position.set(px, FLOOR_Y - 0.18, pz);
      shedGroup.add(collar);
    }
  }

  for (let i = 0; i < 6; i++) {
    const jz = -SHED_HALF_D + 0.25 + (i / 5) * (SHED_D - 0.5);
    const joist = new THREE.Mesh(new THREE.BoxGeometry(SHED_W + 0.2, 0.15, 0.12), timberMat);
    joist.position.set(0, FLOOR_Y - SLAT_THICKNESS - 0.075, jz);
    joist.castShadow = true;
    joist.receiveShadow = true;
    shedGroup.add(joist);
  }

  // 38 individual slatted wooden/bamboo floor planks with crisp visible 0.04m gaps
  const slatGroup = new THREE.Group();
  slatGroup.name = 'Macha_SlattedFloor';
  const slatCount = 38;
  const slatGap = 0.042;
  const slatWidth = (SHED_W - slatGap * (slatCount - 1)) / slatCount;
  const slatGeo = new THREE.BoxGeometry(slatWidth, SLAT_THICKNESS, SHED_D);
  for (let i = 0; i < slatCount; i++) {
    const sx = -SHED_HALF_W + slatWidth / 2 + i * (slatWidth + slatGap);
    const plank = new THREE.Mesh(slatGeo, slatMat);
    plank.position.set(sx, FLOOR_Y - SLAT_THICKNESS / 2, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    slatGroup.add(plank);
  }
  shedGroup.add(slatGroup);

  // Cozy dry straw bedding in the Left Nursery Pen
  const strawBed = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.055, 2.35), strawBrightMat);
  strawBed.position.set(-3.35, FLOOR_Y + 0.028, -0.75);
  strawBed.receiveShadow = true;
  shedGroup.add(strawBed);

  // Half-height ventilated railings & 3 interior partition pens
  const buildRailSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    height = 0.92,
    mat: THREE.Material = timberMat
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const seg = new THREE.Group();
    seg.position.set((x1 + x2) / 2, FLOOR_Y, (z1 + z2) / 2);
    seg.rotation.y = Math.atan2(dx, dz);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, len), mat);
    topBar.position.y = height;
    topBar.castShadow = true;
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.075, len), mat);
    midBar.position.y = height * 0.56;
    const lowBar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.075, len), bambooMat);
    lowBar.position.y = height * 0.22;
    seg.add(topBar, midBar, lowBar);

    const num = Math.max(2, Math.floor(len / 0.34));
    for (let i = 0; i <= num; i++) {
      const zOff = -len / 2 + (i / num) * len;
      const bal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.024, height, 6),
        i % 2 === 0 ? bambooMat : mat
      );
      bal.position.set(0, height / 2, zOff);
      seg.add(bal);
    }
    shedGroup.add(seg);
  };

  buildRailSegment(-SHED_HALF_W + 0.15, -SHED_HALF_D + 0.12, SHED_HALF_W - 0.15, -SHED_HALF_D + 0.12, 0.96);
  buildRailSegment(-SHED_HALF_W + 0.12, -SHED_HALF_D + 0.15, -SHED_HALF_W + 0.12, SHED_HALF_D - 0.15, 0.96);
  buildRailSegment(SHED_HALF_W - 0.12, -SHED_HALF_D + 0.15, SHED_HALF_W - 0.12, SHED_HALF_D - 0.15, 0.96);
  buildRailSegment(-SHED_HALF_W + 0.15, SHED_HALF_D - 0.12, 2.62, SHED_HALF_D - 0.12, 0.94);
  buildRailSegment(4.08, SHED_HALF_D - 0.12, SHED_HALF_W - 0.15, SHED_HALF_D - 0.12, 0.94);
  buildRailSegment(-1.7, -SHED_HALF_D + 0.15, -1.7, SHED_HALF_D - 0.15, 0.88, bambooMat);
  buildRailSegment(1.7, -SHED_HALF_D + 0.15, 1.7, SHED_HALF_D - 0.15, 0.92, timberMat);

  for (const [px, hex] of [[-3.4, '#3D9B72'], [0.0, '#1B7F80'], [3.35, '#D97B29']] as Array<[number, string]>) {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.04), makeMat(hex, 0.72, 0.04));
    sign.position.set(px, FLOOR_Y + 2.38, SHED_HALF_D + 0.02);
    shedGroup.add(sign);
  }

  // Sloping Front Wooden Ramp
  const rampGroup = new THREE.Group();
  rampGroup.name = 'Macha_AccessRamp';
  const rampLen = Math.hypot(RAMP_Z_END - RAMP_Z_START, RAMP_Y_START - RAMP_Y_END);
  const rampPitch = Math.atan2(RAMP_Y_START - RAMP_Y_END, RAMP_Z_END - RAMP_Z_START);
  rampGroup.position.set(RAMP_X_CENTER, (RAMP_Y_START + RAMP_Y_END) / 2, (RAMP_Z_START + RAMP_Z_END) / 2);
  rampGroup.rotation.x = rampPitch;
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(RAMP_W, 0.08, rampLen), slatMat);
  rampDeck.castShadow = true;
  rampDeck.receiveShadow = true;
  rampGroup.add(rampDeck);
  for (let i = 0; i < 11; i++) {
    const cz = -rampLen / 2 + 0.2 + (i / 10) * (rampLen - 0.4);
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(RAMP_W - 0.08, 0.045, 0.065), timberMat);
    cleat.position.set(0, 0.06, cz);
    rampGroup.add(cleat);
  }
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, rampLen), timberMat);
    rail.position.set(side * (RAMP_W / 2 - 0.04), 0.54, 0);
    rampGroup.add(rail);
    for (const pz of [-rampLen / 2 + 0.2, 0, rampLen / 2 - 0.2]) {
      const rp = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.58, 0.07), timberMat);
      rp.position.set(side * (RAMP_W / 2 - 0.04), 0.27, pz);
      rampGroup.add(rp);
    }
  }
  shedGroup.add(rampGroup);

  // Exterior V-shaped feeding troughs filled with chopped green Napier grass
  const buildVTrough = (xCenter: number, zPos: number, length: number) => {
    const tg = new THREE.Group();
    tg.position.set(xCenter, FLOOR_Y + 0.38, zPos);
    const sideGeo = new THREE.BoxGeometry(length, 0.26, 0.045);
    const s1 = new THREE.Mesh(sideGeo, troughMat);
    s1.position.set(0, 0.05, 0.14);
    s1.rotation.x = 0.52;
    const s2 = new THREE.Mesh(sideGeo, troughMat);
    s2.position.set(0, 0.05, -0.14);
    s2.rotation.x = -0.52;
    const grassMound = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.19, length - 0.12, 8),
      choppedGrassMat
    );
    grassMound.rotation.z = Math.PI / 2;
    grassMound.scale.set(1, 0.65, 1.05);
    grassMound.position.y = 0.11;
    tg.add(s1, s2, grassMound);
    for (const ex of [-length / 2 + 0.05, length / 2 - 0.05]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.4), timberMat);
      cap.position.set(ex, 0.03, 0);
      tg.add(cap);
    }
    shedGroup.add(tg);
  };
  buildVTrough(-1.25, SHED_HALF_D + 0.26, 6.9);
  buildVTrough(0.0, -SHED_HALF_D - 0.26, 8.6);

  // Hanging red & blue water buckets inside pens (used by drinking AI!)
  const bucketPositions: Array<{ x: number; z: number; color: string }> = [
    { x: -4.45, z: 1.55, color: '#E24C4B' },
    { x: -0.9, z: -1.7, color: '#2A7EC4' },
    { x: 2.35, z: -1.7, color: '#E24C4B' },
    { x: 4.45, z: 1.35, color: '#2A7EC4' },
  ];
  for (const b of bucketPositions) {
    const bg = new THREE.Group();
    bg.position.set(b.x, FLOOR_Y + 0.32, b.z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.155, 0.32, 12), makeMat(b.color, 0.52, 0.08));
    body.castShadow = true;
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.185, 12), makeMat('#52B4DC', 0.18, 0.12));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.12;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.014, 6, 14, Math.PI), makeMat('#C8CFD6', 0.42, 0.55));
    handle.position.y = 0.16;
    bg.add(body, water, handle);
    shedGroup.add(bg);
  }

  for (const sz of [-SHED_HALF_D + 0.2, SHED_HALF_D - 0.2]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(SHED_W + 0.6, 0.18, 0.18), timberMat);
    beam.position.set(0, 3.55, sz);
    shedGroup.add(beam);
  }

  // Toggleable pitched corrugated tin roof
  const roofGroup = new THREE.Group();
  roofGroup.name = 'Macha_TinRoof';
  const roofW = SHED_W + 1.85;
  const roofSlopeLen = 3.95;
  const roofAngle = 0.36;
  const ridgeY = 4.65;
  const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.1, roofSlopeLen), tinRoofMat);
  frontPanel.position.set(0, ridgeY - Math.sin(roofAngle) * (roofSlopeLen / 2), Math.cos(roofAngle) * (roofSlopeLen / 2));
  frontPanel.rotation.x = roofAngle;
  frontPanel.castShadow = true;
  frontPanel.receiveShadow = true;
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.1, roofSlopeLen), tinRoofMat);
  backPanel.position.set(0, ridgeY - Math.sin(roofAngle) * (roofSlopeLen / 2), -Math.cos(roofAngle) * (roofSlopeLen / 2));
  backPanel.rotation.x = -roofAngle;
  backPanel.castShadow = true;
  backPanel.receiveShadow = true;
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.12, 0.16, 0.32), ridgeMat);
  ridgeCap.position.set(0, ridgeY + 0.06, 0);
  roofGroup.add(frontPanel, backPanel, ridgeCap);
  for (const gx of [-SHED_HALF_W + 0.2, -1.7, 1.7, SHED_HALF_W - 0.2]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, SHED_D + 0.1), timberMat);
    tie.position.set(gx, 3.62, 0);
    const king = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.98, 0.14), timberMat);
    king.position.set(gx, 4.12, 0);
    roofGroup.add(tie, king);
  }
  shedGroup.add(roofGroup);

  // =========================================================================
  // ZONE B: HIGH-YIELD NAPIER GRASS FIELD & FODDER PROCESSING CORNER
  // =========================================================================
  const napierGroup = new THREE.Group();
  napierGroup.name = 'ZoneB_NapierField';
  root.add(napierGroup);

  const napierRng = seededRandom(404);
  const stalkData: Array<{ x: number; z: number; h: number; tiltX: number; tiltZ: number; phase: number; color: number }> = [];
  for (let r = 0; r < 6; r++) {
    const rx = -13.6 + r * 1.22;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.2, 8.4), soilMat);
    bed.position.set(rx, 0.1, -0.4);
    bed.receiveShadow = true;
    bed.castShadow = true;
    napierGroup.add(bed);
    for (let c = 0; c < 16; c++) {
      const cz = -0.4 - 4.2 + 0.45 + (c / 15) * 7.5;
      for (let s = 0; s < 3; s++) {
        stalkData.push({
          x: rx + (napierRng() - 0.5) * 0.42,
          z: cz + (napierRng() - 0.5) * 0.34,
          h: 1.42 + napierRng() * 0.72,
          tiltX: (napierRng() - 0.5) * 0.14,
          tiltZ: (napierRng() - 0.5) * 0.14,
          phase: napierRng() * Math.PI * 2,
          color: Math.floor(napierRng() * 3),
        });
      }
    }
  }

  const stalkGeo = new THREE.CylinderGeometry(0.022, 0.042, 1.0, 6);
  stalkGeo.translate(0, 0.5, 0);
  const stalkInst = new THREE.InstancedMesh(stalkGeo, makeMat('#4D9B35', 0.84, 0.02), stalkData.length);
  stalkInst.castShadow = true;
  stalkInst.receiveShadow = true;
  const bladeParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.ConeGeometry(0.085, 0.9, 4);
    b.scale(0.32, 1.0, 1.0);
    b.translate(0, 0.45, 0);
    b.rotateZ(0.78);
    b.rotateY((i / 3) * Math.PI * 2 + 0.3);
    b.translate(0, 0.82 - i * 0.14, 0);
    bladeParts.push(b);
  }
  const bladeInst = new THREE.InstancedMesh(safeMerge(bladeParts), makeMat('#69C143', 0.8, 0.02), stalkData.length);
  bladeInst.castShadow = true;
  const dummy = new THREE.Object3D();
  const cArr = [new THREE.Color('#4A9C32'), new THREE.Color('#63B83F'), new THREE.Color('#78CC49')];
  for (let i = 0; i < stalkData.length; i++) {
    const d = stalkData[i];
    dummy.position.set(d.x, 0.18, d.z);
    dummy.rotation.set(d.tiltX, d.phase, d.tiltZ);
    dummy.scale.set(1, d.h, 1);
    dummy.updateMatrix();
    stalkInst.setMatrixAt(i, dummy.matrix);
    bladeInst.setMatrixAt(i, dummy.matrix);
    bladeInst.setColorAt(i, cArr[d.color]);
  }
  stalkInst.instanceMatrix.needsUpdate = true;
  bladeInst.instanceMatrix.needsUpdate = true;
  if (bladeInst.instanceColor) bladeInst.instanceColor.needsUpdate = true;
  napierGroup.add(stalkInst, bladeInst);

  // Fodder processing corner + Chaff cutter
  const fodderCorner = new THREE.Group();
  fodderCorner.name = 'Fodder_ProcessingCorner';
  fodderCorner.position.set(-8.1, 0.02, 5.25);
  root.add(fodderCorner);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.08, 3.0), concreteMat);
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  fodderCorner.add(pad);

  for (const [px, pz, h] of [
    [-1.85, -1.3, 2.55],
    [1.85, -1.3, 2.55],
    [-1.85, 1.3, 2.15],
    [1.85, 1.3, 2.15],
  ] as Array<[number, number, number]>) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, h, 7), bambooMat);
    pole.position.set(px, h / 2, pz);
    pole.castShadow = true;
    fodderCorner.add(pole);
  }
  const leanRoof = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.08, 3.15), tinRoofMat);
  leanRoof.position.set(0, 2.4, 0);
  leanRoof.rotation.x = 0.16;
  leanRoof.castShadow = true;
  fodderCorner.add(leanRoof);

  const cutter = new THREE.Group();
  cutter.name = 'Chaff_Cutter';
  cutter.position.set(-0.35, 0.08, 0);
  const cutterFrameMat = makeMat('#24708C', 0.56, 0.25);
  const cutterSteelMat = makeMat('#C4CBD1', 0.44, 0.52);
  for (const lx of [-0.46, 0.46]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.88, 0.075), cutterFrameMat);
      leg.position.set(lx, 0.44, lz);
      leg.castShadow = true;
      cutter.add(leg);
    }
  }
  const bodyBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 0.68), cutterFrameMat);
  bodyBox.position.set(0, 0.92, 0);
  bodyBox.castShadow = true;
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.48), cutterSteelMat);
  chute.position.set(-0.88, 1.0, 0);
  chute.rotation.z = 0.1;
  const chuteGrass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.95, 7), choppedGrassMat);
  chuteGrass.rotation.z = Math.PI / 2 + 0.08;
  chuteGrass.position.set(-0.92, 1.12, 0);
  const cutterWheel = new THREE.Group();
  cutterWheel.position.set(0.55, 0.96, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 22), makeMat('#C84436', 0.55, 0.25));
  rim.rotation.y = Math.PI / 2;
  cutterWheel.add(rim);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.88, 0.06), cutterSteelMat);
    spoke.rotation.x = (i / 4) * Math.PI;
    cutterWheel.add(spoke);
  }
  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 8), timberMat);
  crank.rotation.z = Math.PI / 2;
  crank.position.set(0.12, 0.36, 0);
  cutterWheel.add(crank);
  cutter.add(bodyBox, chute, chuteGrass, cutterWheel);
  fodderCorner.add(cutter);

  for (const [bx, bz, ry] of [[-1.4, 0.65, 0.3], [-1.25, -0.55, -0.2]] as Array<[number, number, number]>) {
    const bundle = new THREE.Group();
    const gCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 1.2, 10), choppedGrassMat);
    gCyl.rotation.z = Math.PI / 2;
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.024, 6, 12), strawMat);
    rope.rotation.y = Math.PI / 2;
    bundle.add(gCyl, rope);
    bundle.position.set(bx, 0.24, bz);
    bundle.rotation.y = ry;
    bundle.castShadow = true;
    fodderCorner.add(bundle);
  }

  for (const [kx, kz, filled] of [[1.15, 0.45, true], [1.45, -0.45, true], [0.65, 0.85, false]] as Array<[number, number, boolean]>) {
    const basket = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.34, 12), bambooMat);
    bBody.position.y = 0.17;
    bBody.castShadow = true;
    const rimB = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 6, 14), timberMat);
    rimB.rotation.x = Math.PI / 2;
    rimB.position.y = 0.33;
    basket.add(bBody, rimB);
    if (filled) {
      const pile = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 8), choppedGrassMat);
      pile.scale.set(1, 0.56, 1);
      pile.position.y = 0.34;
      basket.add(pile);
    }
    basket.position.set(kx, 0.08, kz);
    fodderCorner.add(basket);
  }

  // =========================================================================
  // ZONE C: LARGER, VARIED BANGLADESHI VILLAGE HOUSES & DETAILED TROPICAL TREES
  // =========================================================================
  const villageGroup = new THREE.Group();
  villageGroup.name = 'ZoneC_RuralVillage';
  root.add(villageGroup);

  const shutterWoodMat = makeMat('#2F6F75', 0.72, 0.05);
  const shutterWarmMat = makeMat('#6E472D', 0.78, 0.04);
  const mudWallMat = makeMat('#CEAA7C', 0.94, 0.01);
  const plasterCreamMat = makeMat('#ECE3D5', 0.9, 0.02);
  const plasterMintMat = makeMat('#DCE8E1', 0.9, 0.02);

  // Rustic Bamboo Fencing helper
  const buildBambooFence = (x1: number, z1: number, x2: number, z2: number, parent: THREE.Object3D = villageGroup) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const fg = new THREE.Group();
    fg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    fg.rotation.y = Math.atan2(dx, dz);
    for (const ry of [0.38, 0.78, 1.08]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), bambooMat);
      rail.position.y = ry;
      fg.add(rail);
    }
    const posts = Math.max(2, Math.floor(len / 1.15));
    for (let i = 0; i <= posts; i++) {
      const pz = -len / 2 + (i / posts) * len;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 1.24, 6), bambooMat);
      p.position.set(0, 0.62, pz);
      fg.add(p);
    }
    parent.add(fg);
  };

  // Shuttered window builder
  const buildShutteredWindow = (x: number, y: number, z: number, shutterMat: THREE.Material) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.84, 0.08), makeMat('#354E61', 0.45, 0.14));
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.96, 0.05), timberMat);
    frame.position.z = -0.02;
    const shL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.84, 0.045), shutterMat);
    shL.position.set(-0.56, 0, 0.05);
    shL.rotation.y = -0.35;
    const shR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.84, 0.045), shutterMat);
    shR.position.set(0.56, 0, 0.05);
    shR.rotation.y = 0.35;
    const sunshade = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.36), concreteMat);
    sunshade.position.set(0, 0.54, 0.14);
    wg.add(frame, glass, shL, shR, sunshade);
    return wg;
  };

  // Larger, authentic varied village houses (~1.5x bigger, verandas, shutters, courtyards!)
  const buildCourtyardCompound = (
    x: number,
    z: number,
    ry: number,
    style: 'chouchala-tin' | 'brick-veranda' | 'matir-ghor' | 'dochala-bera' | 'gola-store',
    scale = 1.0
  ) => {
    const hg = new THREE.Group();
    hg.position.set(x, 0, z);
    hg.rotation.y = ry;
    hg.scale.setScalar(scale);

    if (style === 'gola-store') {
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 1.05, 10), timberMat);
      stilt.position.y = 0.52;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.32, 2.25, 12), beraMat);
      body.position.y = 2.15;
      body.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.65, 12), strawMat);
      roof.position.y = 4.05;
      roof.castShadow = true;
      hg.add(stilt, body, roof);
      villageGroup.add(hg);
      return;
    }

    // Swept packed-earth courtyard pad (উঠান)
    const courtW = style === 'brick-veranda' ? 11.4 : 9.6;
    const courtD = style === 'brick-veranda' ? 8.6 : 7.6;
    const court = new THREE.Mesh(new THREE.BoxGeometry(courtW, 0.04, courtD), yardMat);
    court.position.set(0, 0.02, 1.2);
    court.receiveShadow = true;
    hg.add(court);

    if (style === 'chouchala-tin') {
      const w = 7.6;
      const d = 5.0;
      const h = 3.2;
      // Plinth + front veranda steps
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.52, d + 2.0), concreteMat);
      plinth.position.set(0, 0.26, 0.7);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plasterMintMat);
      wall.position.y = 0.52 + h / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      hg.add(plinth, wall);

      // Veranda pillars + overhanging awning
      for (const vx of [-w / 2 + 0.15, -1.25, 1.25, w / 2 - 0.15]) {
        const vp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.55, 0.18), timberMat);
        vp.position.set(vx, 0.52 + 1.28, d / 2 + 1.45);
        vp.castShadow = true;
        hg.add(vp);
      }
      const vRail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.72, 0.08), beraMat);
      vRail.position.set(-1.9, 0.9, d / 2 + 1.45);
      vRail.scale.x = 0.36;
      const vRailR = vRail.clone();
      vRailR.position.x = 1.9;
      hg.add(vRail, vRailR);

      const vRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.12, 2.15), tinRoofMat);
      vRoof.position.set(0, 3.15, d / 2 + 0.78);
      vRoof.rotation.x = 0.22;
      vRoof.castShadow = true;
      hg.add(vRoof);

      // Door & shuttered windows
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.25, 0.1), timberMat);
      door.position.set(0, 1.65, d / 2 + 0.03);
      hg.add(door);
      hg.add(buildShutteredWindow(-2.25, 2.0, d / 2 + 0.03, shutterWoodMat));
      hg.add(buildShutteredWindow(2.25, 2.0, d / 2 + 0.03, shutterWoodMat));

      // Hipped Chouchala corrugated tin roof
      const rGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.35, 4);
      rGeo.rotateY(Math.PI / 4);
      const roof = new THREE.Mesh(rGeo, tinRoofMat);
      roof.scale.set(1.12, 1.0, d / w + 0.22);
      roof.position.y = 0.52 + h + 1.12;
      roof.castShadow = true;
      hg.add(roof);
    } else if (style === 'brick-veranda') {
      const w = 8.6;
      const d = 5.4;
      const h = 3.55;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.56, d + 2.2), concreteMat);
      plinth.position.set(0, 0.28, 0.78);
      const dado = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 1.15, d + 0.06), brickMat);
      dado.position.y = 0.56 + 0.58;
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w, h - 1.15, d), plasterCreamMat);
      upper.position.y = 0.56 + 1.15 + (h - 1.15) / 2;
      upper.castShadow = true;
      upper.receiveShadow = true;
      hg.add(plinth, dado, upper);

      // Veranda arcade columns
      for (const vx of [-w / 2 + 0.2, -1.6, 1.6, w / 2 - 0.2]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.0, 0.28), plasterCreamMat);
        col.position.set(vx, 2.06, d / 2 + 1.65);
        col.castShadow = true;
        hg.add(col);
      }
      const vSlab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.24, 2.2), makeMat('#C5644C', 0.84, 0.04));
      vSlab.position.set(0, 3.56, d / 2 + 0.8);
      vSlab.castShadow = true;
      hg.add(vSlab);

      const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.85, 0.34, d + 0.85), concreteMat);
      roofSlab.position.y = 0.56 + h + 0.16;
      roofSlab.castShadow = true;
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.85, 0.45, 0.24), makeMat('#C5644C', 0.84, 0.04));
      parapet.position.set(0, 0.56 + h + 0.54, d / 2 + 0.3);
      hg.add(roofSlab, parapet);
      const parapetBack = parapet.clone();
      parapetBack.position.z = -(d / 2 + 0.3);
      hg.add(parapetBack);

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.35, 0.1), timberMat);
      door.position.set(0, 1.72, d / 2 + 0.04);
      hg.add(door);
      hg.add(buildShutteredWindow(-2.65, 2.15, d / 2 + 0.04, shutterWarmMat));
      hg.add(buildShutteredWindow(2.65, 2.15, d / 2 + 0.04, shutterWarmMat));

      // Side kitchen lean-to wing
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.35, 3.2), brickMat);
      wing.position.set(w / 2 + 1.35, 1.18, -0.4);
      wing.castShadow = true;
      const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 3.6), tinRustMat);
      wingRoof.position.set(w / 2 + 1.4, 2.55, -0.4);
      wingRoof.rotation.z = -0.2;
      hg.add(wing, wingRoof);
    } else if (style === 'matir-ghor') {
      // Authentic traditional earthen mud house with thick overhanging thatched straw roof
      const w = 6.8;
      const d = 4.9;
      const h = 2.85;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.62, d + 1.6), makeMat('#B58E62', 0.94, 0.01));
      plinth.position.set(0, 0.31, 0.4);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mudWallMat);
      wall.position.y = 0.62 + h / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      hg.add(plinth, wall);

      // Thick overhanging thatched hip roof
      const thGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.86, 2.55, 4);
      thGeo.rotateY(Math.PI / 4);
      const thatch = new THREE.Mesh(thGeo, strawMat);
      thatch.scale.set(1.18, 1.0, d / w + 0.28);
      thatch.position.y = 0.62 + h + 1.05;
      thatch.castShadow = true;
      const thCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.28, 0.46), strawBrightMat);
      thCap.position.y = 0.62 + h + 2.28;
      hg.add(thatch, thCap);

      // Bamboo veranda posts supporting deep front eaves
      for (const vx of [-w / 2 - 0.1, 0, w / 2 + 0.1]) {
        if (vx === 0) continue;
        const bp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 2.45, 7), bambooMat);
        bp.position.set(vx, 0.62 + 1.22, d / 2 + 0.95);
        hg.add(bp);
      }

      const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.05, 0.12), shutterWarmMat);
      door.position.set(0, 1.65, d / 2 + 0.04);
      hg.add(door);
      hg.add(buildShutteredWindow(-2.05, 1.85, d / 2 + 0.04, shutterWarmMat));
      hg.add(buildShutteredWindow(2.05, 1.85, d / 2 + 0.04, shutterWarmMat));

      // Earthen water pitcher (kolshi) by steps
      const kolshi = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), makeMat('#B55A38', 0.72, 0.04));
      kolshi.position.set(1.3, 0.85, d / 2 + 0.55);
      hg.add(kolshi);
    } else {
      // dochala-bera: woven bamboo upper walls + weathered rust/teal tin pitched roof
      const w = 7.0;
      const d = 4.6;
      const h = 2.95;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.65, 0.48, d + 1.3), concreteMat);
      plinth.position.set(0, 0.24, 0.35);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), beraMat);
      wall.position.y = 0.48 + h / 2;
      wall.castShadow = true;
      hg.add(plinth, wall);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.09), timberMat);
      door.position.set(-0.85, 1.54, d / 2 + 0.03);
      hg.add(door);
      hg.add(buildShutteredWindow(1.75, 1.9, d / 2 + 0.03, shutterWoodMat));
      const sl = d * 0.78;
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(w + 1.3, 0.11, sl), tinTealMat);
      p1.position.set(0, 0.48 + h + 0.68, d * 0.28);
      p1.rotation.x = 0.44;
      p1.castShadow = true;
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(w + 1.3, 0.11, sl), tinRustMat);
      p2.position.set(0, 0.48 + h + 0.68, -d * 0.28);
      p2.rotation.x = -0.44;
      p2.castShadow = true;
      hg.add(p1, p2);
    }

    // Courtyard low bamboo fence edges
    buildBambooFence(-courtW / 2, -courtD / 2 + 1.2, courtW / 2, -courtD / 2 + 1.2, hg);
    buildBambooFence(-courtW / 2, -courtD / 2 + 1.2, -courtW / 2, courtD / 2 + 1.2, hg);
    villageGroup.add(hg);
  };

  buildCourtyardCompound(-19.5, -15.5, 0.28, 'chouchala-tin', 1.05);
  buildCourtyardCompound(-5.8, -20.5, -0.08, 'brick-veranda', 1.08);
  buildCourtyardCompound(10.2, -19.2, -0.24, 'dochala-bera', 1.04);
  buildCourtyardCompound(20.6, -11.5, -0.56, 'matir-ghor', 1.02);
  buildCourtyardCompound(-24.2, -5.2, 0.52, 'gola-store', 1.05);

  // Varied-size golden haystacks (খড়ের গাদা)
  const buildHaystack = (x: number, z: number, radius: number, height: number, mat: THREE.Material) => {
    const hsGroup = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius * 1.06, height * 0.42, 14), mat);
    base.position.y = height * 0.21;
    base.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.0, height * 0.66, 14), mat);
    cap.position.y = height * 0.72;
    cap.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height * 1.15, 6), bambooMat);
    pole.position.y = height * 0.56;
    hsGroup.add(base, cap, pole);
    hsGroup.position.set(x, 0, z);
    villageGroup.add(hsGroup);
  };
  buildHaystack(-14.6, -9.2, 1.48, 3.15, strawMat);
  buildHaystack(-12.2, -8.8, 0.92, 1.95, strawBrightMat);
  buildHaystack(15.2, -12.6, 1.65, 3.45, strawBrightMat);
  buildHaystack(0.2, -13.2, 1.2, 2.55, strawMat);

  // Hero compound bamboo fencing
  buildBambooFence(-14.6, -5.6, 8.2, -5.6);
  buildBambooFence(-14.6, -5.6, -14.6, 6.2);
  buildBambooFence(8.2, -5.6, 8.2, 1.8);

  // Village Pond (পুকুর) with grassy stepped banks & bamboo ghat
  const pondGroup = new THREE.Group();
  pondGroup.name = 'Village_Pond';
  pondGroup.position.set(13.8, 0, 1.8);
  root.add(pondGroup);

  const bankRing = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.5, 0.3, 24), makeMat('#6BAE4A', 0.92, 0.02));
  bankRing.scale.set(1.0, 1, 1.25);
  bankRing.position.y = 0.05;
  bankRing.receiveShadow = true;
  pondGroup.add(bankRing);

  const pondSurface = new THREE.Mesh(new THREE.CircleGeometry(4.15, 24), pondWaterMat);
  pondSurface.rotation.x = -Math.PI / 2;
  pondSurface.scale.set(1.0, 1.22, 1);
  pondSurface.position.y = 0.2;
  pondGroup.add(pondSurface);

  const lilyMat = makeMat('#489A42', 0.8, 0.02);
  for (const [lx, lz, lr] of [[1.6, -1.5, 0.34], [2.1, -0.8, 0.25], [-1.4, 1.8, 0.32], [0.8, 2.2, 0.24]] as Array<[number, number, number]>) {
    const padL = new THREE.Mesh(new THREE.CircleGeometry(lr, 10, 0.2, Math.PI * 1.85), lilyMat);
    padL.rotation.x = -Math.PI / 2;
    padL.position.set(lx, 0.215, lz);
    pondGroup.add(padL);
  }
  const ghat = new THREE.Group();
  ghat.position.set(-4.05, 0.22, 0.4);
  for (let i = 0; i < 4; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 1.4), bambooMat);
    plank.position.set(i * 0.46, 0.08 - i * 0.02, 0);
    ghat.add(plank);
  }
  for (const gz of [-0.62, 0.62]) {
    const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 1.15, 6), bambooMat);
    gp.position.set(1.38, 0.35, gz);
    ghat.add(gp);
  }
  pondGroup.add(ghat);

  // --- Upgraded Detailed Tropical Trees ---
  const palmFrondShared = buildFeatheredPalmFrond(3.5, 0.55, 9, 0.72);
  const supariFrondShared = buildFeatheredPalmFrond(2.25, 0.4, 7, 0.48);
  const palmFrondMat = makeMat('#429338', 0.8, 0.02);
  const palmFrondLightMat = makeMat('#5FB444', 0.78, 0.02);
  const supariTrunkMat = makeMat('#8B8170', 0.88, 0.02);
  const bananaLeafMat = makeMat('#5CB23A', 0.76, 0.02);
  const bananaStemMat = makeMat('#76A846', 0.85, 0.02);
  const mangoDarkMat = makeMat('#2F742C', 0.86, 0.02);
  const mangoMidMat = makeMat('#439236', 0.84, 0.02);
  const mangoLightMat = makeMat('#66BA43', 0.82, 0.02);
  const mangoSunMat = makeMat('#82CC4E', 0.8, 0.02);

  // Detailed ringed coconut palm with 12 gracefully drooping feathered fronds
  const buildCoconutPalm = (x: number, z: number, h: number, lean: number, ry: number) => {
    const pg = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.35, h * 0.4, 0),
      new THREE.Vector3(lean * 0.85, h * 0.78, 0),
      new THREE.Vector3(lean, h, 0),
    ]);
    const tMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.2, 8, false), barkMat);
    tMesh.castShadow = true;
    pg.add(tMesh);

    // Sculpted annular bark rings along trunk
    const ringParts: THREE.BufferGeometry[] = [];
    const ringCount = Math.floor(h * 1.9);
    for (let i = 1; i < ringCount; i++) {
      const p = curve.getPoint(i / ringCount);
      const rg = new THREE.TorusGeometry(0.215 - (i / ringCount) * 0.035, 0.036, 5, 9);
      rg.rotateX(Math.PI / 2);
      rg.translate(p.x, p.y, p.z);
      ringParts.push(rg);
    }
    pg.add(new THREE.Mesh(safeMerge(ringParts), barkMat));

    const crown = new THREE.Group();
    crown.position.set(lean, h, 0);
    for (let i = 0; i < 12; i++) {
      const frond = new THREE.Mesh(
        palmFrondShared,
        i % 3 === 0 ? palmFrondLightMat : palmFrondMat
      );
      frond.rotation.y = (i / 12) * Math.PI * 2 + (i % 2) * 0.14;
      frond.rotation.x = i < 4 ? -0.35 : i < 8 ? 0.04 : 0.36;
      frond.scale.setScalar(0.88 + (i % 3) * 0.08);
      frond.castShadow = true;
      crown.add(frond);
    }
    for (let i = 0; i < 6; i++) {
      const nut = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 7),
        makeMat(i % 2 === 0 ? '#6E9A38' : '#7E5E32', 0.7, 0.04)
      );
      const a = (i / 6) * Math.PI * 2;
      nut.position.set(Math.cos(a) * 0.28, -0.22 - (i % 2) * 0.1, Math.sin(a) * 0.28);
      crown.add(nut);
    }
    pg.add(crown);
    pg.position.set(x, 0, z);
    pg.rotation.y = ry;
    villageGroup.add(pg);
  };

  // Detailed slender betel nut (supari) palm with tufted crownshaft & pinnate fronds
  const buildSupariPalm = (x: number, z: number, h: number, seed: number) => {
    const r = seededRandom(seed);
    const sg = new THREE.Group();
    const lean = (r() - 0.5) * 0.6;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.5, h * 0.5, 0),
      new THREE.Vector3(lean, h, 0),
    ]);
    const tr = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.095, 7, false), supariTrunkMat);
    tr.castShadow = true;
    sg.add(tr);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.8, 7), palmFrondMat);
    shaft.position.set(lean, h - 0.35, 0);
    sg.add(shaft);
    for (let i = 0; i < 8; i++) {
      const f = new THREE.Mesh(supariFrondShared, i % 2 === 0 ? palmFrondLightMat : palmFrondMat);
      f.position.set(lean, h, 0);
      f.rotation.y = (i / 8) * Math.PI * 2;
      f.rotation.x = i < 4 ? -0.32 : 0.14;
      sg.add(f);
    }
    sg.position.set(x, 0, z);
    villageGroup.add(sg);
  };

  // Lush multi-stem banana grove clump with arched midrib leaves, green bunch & mocha flower bud
  const buildBananaGrove = (x: number, z: number, scale: number, seed: number) => {
    const r = seededRandom(seed);
    const gg = new THREE.Group();
    const stems = [
      { ox: 0, oz: 0, s: 1.0, fruit: true },
      { ox: 0.72, oz: 0.4, s: 0.78, fruit: true },
      { ox: -0.62, oz: 0.35, s: 0.56, fruit: false },
    ];
    for (const st of stems) {
      const bg = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.21, 2.25, 9), bananaStemMat);
      stem.position.y = 1.12;
      stem.castShadow = true;
      bg.add(stem);

      for (let i = 0; i < 7; i++) {
        const lCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0.45, 0.65),
          new THREE.Vector3(0, 0.18, 1.38),
          new THREE.Vector3(0, -0.38, 1.92),
        ]);
        const lGeo = new THREE.TubeGeometry(lCurve, 6, 0.032, 4, false);
        const blade = new THREE.BoxGeometry(0.54, 0.03, 1.85);
        blade.translate(0, 0.08, 0.96);
        blade.rotateX(0.28 + (i % 2) * 0.24);
        const lg = new THREE.Group();
        lg.add(new THREE.Mesh(lGeo, bananaStemMat));
        lg.add(new THREE.Mesh(blade, bananaLeafMat));
        lg.position.y = 2.08 - (i % 3) * 0.14;
        lg.rotation.y = (i / 7) * Math.PI * 2 + r() * 0.3;
        bg.add(lg);
      }

      if (st.fruit) {
        const bunch = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.66, 8), makeMat('#6AA936', 0.78, 0.02));
        bunch.position.set(0.28, 1.56, 0.14);
        const mocha = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 7), makeMat('#7B2C45', 0.76, 0.04));
        mocha.position.set(0.28, 1.12, 0.14);
        mocha.rotation.x = Math.PI;
        bg.add(bunch, mocha);
      }
      bg.position.set(st.ox, 0, st.oz);
      bg.scale.setScalar(st.s);
      gg.add(bg);
    }
    gg.position.set(x, 0, z);
    gg.scale.setScalar(scale);
    villageGroup.add(gg);
  };

  // Segmented graceful bamboo grove with node rings & feathery layered leaf sprays
  const buildBambooGrove = (x: number, z: number, seed: number) => {
    const bg = new THREE.Group();
    const r = seededRandom(seed);
    for (let i = 0; i < 10; i++) {
      const h = 5.8 + r() * 3.4;
      const bx = (r() - 0.5) * 1.9;
      const bz = (r() - 0.5) * 1.9;
      const bowX = (r() - 0.5) * 1.3;
      const bowZ = (r() - 0.5) * 1.3;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bx, 0, bz),
        new THREE.Vector3(bx + bowX * 0.35, h * 0.55, bz + bowZ * 0.35),
        new THREE.Vector3(bx + bowX, h, bz + bowZ),
      ]);
      bg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 9, 0.06, 6, false), bambooMat));
      for (let k = 0; k < 4; k++) {
        const p = curve.getPoint(0.55 + k * 0.14);
        const tuft = new THREE.Mesh(
          new THREE.SphereGeometry(0.92 - k * 0.1, 8, 6),
          k % 2 === 0 ? mangoLightMat : mangoMidMat
        );
        tuft.scale.set(1.4, 0.42, 1.15);
        tuft.position.set(p.x + (r() - 0.5) * 0.4, p.y, p.z + (r() - 0.5) * 0.4);
        bg.add(tuft);
      }
    }
    bg.position.set(x, 0, z);
    villageGroup.add(bg);
  };

  // Detailed branching Mango / Rain Tree with buttress roots & layered 4-tone foliage canopy
  const buildTropicalCanopyTree = (x: number, z: number, scale: number, seed: number) => {
    const r = seededRandom(seed);
    const tg = new THREE.Group();

    // Flared buttress trunk base + curved bark trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 3.0, 9), barkMat);
    trunk.position.y = 1.48;
    trunk.castShadow = true;
    tg.add(trunk);

    // 5 spreading primary limbs + layered leaf clusters at every branch tip
    const darkParts: THREE.BufferGeometry[] = [];
    const midParts: THREE.BufferGeometry[] = [];
    const lightParts: THREE.BufferGeometry[] = [];
    const sunParts: THREE.BufferGeometry[] = [];

    const limbCount = 5;
    for (let i = 0; i < limbCount; i++) {
      const ang = (i / limbCount) * Math.PI * 2 + r() * 0.4;
      const spread = 1.65 + r() * 0.7;
      const tipY = 4.2 + r() * 0.9;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 2.55, 0),
        new THREE.Vector3(Math.cos(ang) * spread * 0.55, 3.35 + r() * 0.35, Math.sin(ang) * spread * 0.55),
        new THREE.Vector3(Math.cos(ang) * spread, tipY, Math.sin(ang) * spread),
      ]);
      const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.14, 6, false), barkMat);
      limb.castShadow = true;
      tg.add(limb);

      const tip = curve.getPoint(1);
      // Add 4 overlapping flattened curved foliage pads around each limb tip
      for (let k = 0; k < 4; k++) {
        const ka = r() * Math.PI * 2;
        const kr = 0.72 + r() * 0.56;
        const padGeo = new THREE.SphereGeometry(kr, 9, 7);
        padGeo.scale(1.38, 0.56, 1.24);
        padGeo.translate(
          tip.x + Math.cos(ka) * 0.75 * r(),
          tip.y + (k - 1.2) * 0.42,
          tip.z + Math.sin(ka) * 0.75 * r()
        );
        if (k === 0) darkParts.push(padGeo);
        else if (k === 1) midParts.push(padGeo);
        else if (k === 2) lightParts.push(padGeo);
        else sunParts.push(padGeo);
      }
    }
    // Central high crown pads
    for (let k = 0; k < 4; k++) {
      const cap = new THREE.SphereGeometry(1.15 - k * 0.12, 9, 7);
      cap.scale(1.45, 0.58, 1.32);
      cap.translate((r() - 0.5) * 0.7, 5.15 + k * 0.38, (r() - 0.5) * 0.7);
      if (k < 2) lightParts.push(cap);
      else sunParts.push(cap);
    }

    const addLayer = (arr: THREE.BufferGeometry[], mat: THREE.Material) => {
      if (arr.length === 0) return;
      const m = new THREE.Mesh(safeMerge(arr), mat);
      m.castShadow = true;
      m.receiveShadow = true;
      tg.add(m);
    };
    addLayer(darkParts, mangoDarkMat);
    addLayer(midParts, mangoMidMat);
    addLayer(lightParts, mangoLightMat);
    addLayer(sunParts, mangoSunMat);

    tg.position.set(x, 0, z);
    tg.scale.setScalar(scale);
    villageGroup.add(tg);
  };

  buildCoconutPalm(-11.4, -9.6, 8.2, 1.15, 0.4);
  buildCoconutPalm(-1.8, -15.4, 9.2, -1.25, 2.0);
  buildCoconutPalm(10.8, -8.8, 8.4, 1.05, -0.8);
  buildCoconutPalm(19.6, 2.6, 8.0, -1.0, 1.1);
  buildCoconutPalm(-19.4, 4.8, 7.6, 0.9, 2.7);
  buildSupariPalm(16.2, -3.6, 7.8, 11);
  buildSupariPalm(17.1, -2.4, 6.9, 12);
  buildSupariPalm(15.6, -2.0, 6.2, 13);
  buildSupariPalm(-15.5, -11.2, 7.2, 14);
  buildBananaGrove(9.4, -2.6, 1.06, 21);
  buildBananaGrove(-15.6, 1.0, 1.02, 22);
  buildBananaGrove(-14.6, -3.2, 0.9, 23);
  buildBambooGrove(-21.2, -11.2, 31);
  buildBambooGrove(14.8, -18.2, 32);
  buildTropicalCanopyTree(-13.8, -19.2, 1.18, 41);
  buildTropicalCanopyTree(3.5, -20.8, 1.12, 42);
  buildTropicalCanopyTree(23.8, -15.4, 1.24, 43);
  buildTropicalCanopyTree(-26.0, -1.6, 1.05, 44);
  buildTropicalCanopyTree(24.6, 8.8, 1.14, 45);
  buildTropicalCanopyTree(-23.2, 13.8, 1.02, 46);

  // =========================================================================
  // FLYING STYLIZED BIRDS (Sky_Birds)
  // =========================================================================
  const birdsGroup = new THREE.Group();
  birdsGroup.name = 'Sky_Birds';
  root.add(birdsGroup);
  const birdMat = makeMat('#2F4252', 0.82, 0.05);
  const birds: BirdEntry[] = [];
  for (let i = 0; i < 16; i++) {
    const bg = new THREE.Group();
    const wGeo = new THREE.BoxGeometry(0.46, 0.04, 0.16);
    wGeo.translate(0.23, 0, 0);
    const wingL = new THREE.Mesh(wGeo, birdMat);
    const wGeoR = new THREE.BoxGeometry(0.46, 0.04, 0.16);
    wGeoR.translate(-0.23, 0, 0);
    const wingR = new THREE.Mesh(wGeoR, birdMat);
    bg.add(wingL, wingR);
    birdsGroup.add(bg);
    birds.push({
      group: bg,
      wingL,
      wingR,
      angle: (i / 16) * Math.PI * 2,
      radius: 16 + (i % 5) * 7.5,
      speed: 0.18 + (i % 4) * 0.035,
      height: 11.5 + (i % 4) * 2.1,
      phase: i * 1.1,
      centerX: i < 8 ? -4 : 6,
      centerZ: i < 8 ? -10 : -4,
    });
  }

  // =========================================================================
  // 28 100% UNIQUE BLACK BENGAL GOATS WITH STATEFUL, NON-LOOPING AI
  // =========================================================================
  const goatsGroup = new THREE.Group();
  goatsGroup.name = 'BlackBengal_Herd';
  root.add(goatsGroup);

  // Collision-safe pen bounds with exact inner wall coordinates (wooden rails, partitions & ramp walls)
  const penNursery: PenBounds = {
    minX: -4.22,
    maxX: -2.42,
    minZ: -1.62,
    maxZ: 1.62,
    wallMinX: -4.92,
    wallMaxX: -1.76,
    wallMinZ: -2.42,
    wallMaxZ: 2.42,
    floorY: SLAT_TOP_Y + 0.03,
    troughZs: [1.58, -1.58],
    bucketPoints: [{ x: -4.45, z: 1.55 }],
  };
  const penCenter: PenBounds = {
    minX: -1.02,
    maxX: 1.02,
    minZ: -1.62,
    maxZ: 1.62,
    wallMinX: -1.64,
    wallMaxX: 1.64,
    wallMinZ: -2.42,
    wallMaxZ: 2.42,
    floorY: SLAT_TOP_Y,
    troughZs: [1.58, -1.58],
    bucketPoints: [{ x: -0.9, z: -1.7 }],
  };
  const penBuck: PenBounds = {
    minX: 2.50,
    maxX: 4.10,
    minZ: -1.54,
    maxZ: 1.54,
    wallMinX: 1.76,
    wallMaxX: 4.92,
    wallMinZ: -2.42,
    wallMaxZ: 2.42,
    floorY: SLAT_TOP_Y,
    troughZs: [-1.54],
    bucketPoints: [
      { x: 2.35, z: -1.7 },
      { x: 4.45, z: 1.35 },
    ],
  };
  // Yard bounds strictly clear of ramp side walls (ramp occupies x = 2.58..4.12, z = 2.60..5.75)
  const penYard: PenBounds = {
    minX: 4.82,
    maxX: 7.05,
    minZ: 3.18,
    maxZ: 6.42,
    wallMinX: 4.14,
    wallMaxX: 7.65,
    wallMinZ: 2.85,
    wallMaxZ: 7.15,
    floorY: 0.02,
    troughZs: [],
    bucketPoints: [],
  };
  const penYardLeft: PenBounds = {
    minX: 0.25,
    maxX: 1.88,
    minZ: 3.65,
    maxZ: 6.25,
    wallMinX: -0.45,
    wallMaxX: 2.56,
    wallMinZ: 3.25,
    wallMaxZ: 6.85,
    floorY: 0.02,
    troughZs: [],
    bucketPoints: [],
  };

  const getSafeBounds = (pen: PenBounds, reach: number) => {
    const sMinX = Math.max(pen.minX, pen.wallMinX + reach);
    const sMaxX = Math.min(pen.maxX, pen.wallMaxX - reach);
    const sMinZ = Math.max(pen.minZ, pen.wallMinZ + reach);
    const sMaxZ = Math.min(pen.maxZ, pen.wallMaxZ - reach);
    return {
      minX: Math.min(sMinX, (pen.wallMinX + pen.wallMaxX) * 0.5),
      maxX: Math.max(sMaxX, (pen.wallMinX + pen.wallMaxX) * 0.5),
      minZ: Math.min(sMinZ, (pen.wallMinZ + pen.wallMaxZ) * 0.5),
      maxZ: Math.max(sMaxZ, (pen.wallMinZ + pen.wallMaxZ) * 0.5),
    };
  };

  const goats: GoatEntry[] = [];
  const spawnGoat = (spec: {
    x: number;
    z: number;
    rotY: number;
    role: 'buck' | 'mother' | 'doe' | 'juvenile' | 'kid';
    pen: PenBounds;
    initState: GoatAIState;
    isHero?: boolean;
    isExtra?: boolean;
    motherIndex?: number | null;
    kidIndex?: number | null;
    baseYOffset?: number;
  }) => {
    const idx = goats.length;
    const appearance = generateUniqueGoatAppearance(idx, spec.role);
    const built = buildSculptedGoat(appearance, registerTex, goatSharedMats);
    // Measure exact max horizontal reach INCLUDING full eating/drinking neck lean & horn sweep
    built.group.position.set(0, 0, 0);
    built.group.rotation.set(0, 0, 0);
    built.neckPivot.rotation.x = 0.56;
    built.headPivot.rotation.x = 0.24;
    built.group.updateMatrixWorld(true);
    const localBox = new THREE.Box3().setFromObject(built.group);
    built.neckPivot.rotation.x = 0;
    built.headPivot.rotation.x = 0;
    const reachRadius = Math.max(
      Math.abs(localBox.max.x),
      Math.abs(localBox.min.x),
      Math.abs(localBox.max.z),
      Math.abs(localBox.min.z)
    ) + 0.05;

    const safe = getSafeBounds(spec.pen, reachRadius);
    const spawnX = spec.initState === 'ramp' ? spec.x : clamp(spec.x, safe.minX, safe.maxX);
    const spawnZ = spec.initState === 'ramp' ? spec.z : clamp(spec.z, safe.minZ, safe.maxZ);
    const yBase =
      spec.initState === 'ramp'
        ? getRampHeightAtZ(spawnZ)
        : spec.pen.floorY + (spec.baseYOffset ?? 0);

    built.group.position.set(spawnX, yBase, spawnZ);
    built.group.rotation.y = spec.rotY;
    if (spec.initState === 'ramp') built.group.rotation.x = rampPitch;
    goatsGroup.add(built.group);

    const rng = seededRandom(9200 + idx * 719);
    const initRest = spec.initState === 'rest' ? 1 : 0;
    built.bodyRoot.position.y = initRest ? built.restBodyY : built.standBodyY;

    goats.push({
      index: idx,
      group: built.group,
      bodyRoot: built.bodyRoot,
      neckPivot: built.neckPivot,
      headPivot: built.headPivot,
      jawPivot: built.jawPivot,
      tailPivot: built.tailPivot,
      earL: built.earL,
      earR: built.earR,
      legs: built.legs,
      appearance,
      pen: spec.pen,
      state: spec.initState,
      stateTimer: 2.2 + rng() * 5.2,
      stateElapsed: rng() * 2.0,
      targetPos: new THREE.Vector3(spawnX, yBase, spawnZ),
      targetYaw: spec.rotY,
      walkPhase: rng() * Math.PI * 2,
      restBlend: initRest,
      standBodyY: built.standBodyY,
      restBodyY: built.restBodyY,
      baseYOffset: spec.baseYOffset ?? 0,
      reachRadius,
      seed: idx * 3.17,
      rng,
      isHero: !!spec.isHero,
      isExtra: !!spec.isExtra,
      motherIndex: spec.motherIndex ?? null,
      kidIndex: spec.kidIndex ?? null,
      lastDrinkBucket: spec.pen.bucketPoints[0] ?? null,
      hopCooldown: 1.4 + rng() * 2.8,
      hopAirTime: 0,
      hopHeight: 0.22 + rng() * 0.14,
      lookTargetYaw: (rng() - 0.5) * 0.6,
      lookTimer: 1.5 + rng() * 3.2,
      earTwitchTimer: 0.8 + rng() * 2.5,
    });
  };

  // --- 10 Core Hero Goats (prominently staged & strictly clear of fences/ramp walls!) ---
  spawnGoat({ x: -0.88, z: 1.56, rotY: 0.08, role: 'doe', pen: penCenter, initState: 'eat', isHero: true });
  spawnGoat({ x: -0.02, z: 1.56, rotY: -0.05, role: 'doe', pen: penCenter, initState: 'eat', isHero: true });
  spawnGoat({ x: 0.80, z: 1.54, rotY: 0.05, role: 'juvenile', pen: penCenter, initState: 'eat', isHero: true });
  spawnGoat({ x: -0.78, z: -1.08, rotY: -2.85, role: 'doe', pen: penCenter, initState: 'drink', isHero: true });
  spawnGoat({ x: 0.35, z: 0.22, rotY: -0.35, role: 'doe', pen: penCenter, initState: 'alert', isHero: true });
  spawnGoat({ x: 0.84, z: -0.95, rotY: -2.1, role: 'doe', pen: penCenter, initState: 'rest', isHero: true });
  // Nursery mother (index 6) nursing kid (index 10)
  spawnGoat({ x: -3.28, z: -0.45, rotY: 0.28, role: 'mother', pen: penNursery, initState: 'nurse', isHero: true, kidIndex: 10 });
  // Right Bucks (generous horn clearance from partitions!)
  spawnGoat({ x: 2.85, z: 0.72, rotY: -0.25, role: 'buck', pen: penBuck, initState: 'alert', isHero: true });
  spawnGoat({ x: 3.88, z: -0.52, rotY: -0.55, role: 'buck', pen: penBuck, initState: 'walk', isHero: true });
  // Ramp climber (centered squarely between ramp side rails!)
  spawnGoat({ x: RAMP_X_CENTER, z: 3.95, rotY: Math.PI, role: 'juvenile', pen: penYard, initState: 'ramp', isHero: true });

  // --- Nursery Pen: 1 Nursing Kid + 3 Playful Hopping/Following Kids + 2 Mothers ---
  spawnGoat({ x: -3.12, z: -0.52, rotY: 1.6, role: 'kid', pen: penNursery, initState: 'follow', motherIndex: 6 });
  spawnGoat({ x: -3.86, z: 0.75, rotY: 0.65, role: 'kid', pen: penNursery, initState: 'hop', motherIndex: 6 });
  spawnGoat({ x: -2.75, z: 0.68, rotY: -0.5, role: 'kid', pen: penNursery, initState: 'hop', motherIndex: 6 });
  spawnGoat({ x: -3.98, z: -1.12, rotY: 1.1, role: 'kid', pen: penNursery, initState: 'rest', motherIndex: 6 });
  spawnGoat({ x: -2.62, z: 1.56, rotY: 0.08, role: 'mother', pen: penNursery, initState: 'eat', isExtra: true });
  spawnGoat({ x: -3.95, z: 1.15, rotY: -2.2, role: 'doe', pen: penNursery, initState: 'drink', isExtra: true });

  // --- Additional varied herd across Center, Buck Pen & Farmyard (28 total!) ---
  spawnGoat({ x: -0.92, z: -1.56, rotY: 3.05, role: 'juvenile', pen: penCenter, initState: 'eat', isExtra: true });
  spawnGoat({ x: 0.14, z: -1.56, rotY: 3.15, role: 'doe', pen: penCenter, initState: 'eat', isExtra: true });
  spawnGoat({ x: 0.65, z: 0.72, rotY: -0.9, role: 'kid', pen: penCenter, initState: 'hop', isExtra: true });
  spawnGoat({ x: -0.52, z: -0.45, rotY: 0.75, role: 'doe', pen: penCenter, initState: 'rest', isExtra: true });
  spawnGoat({ x: 2.75, z: -1.18, rotY: 2.95, role: 'buck', pen: penBuck, initState: 'drink', isExtra: true });
  spawnGoat({ x: 3.92, z: 1.05, rotY: -0.95, role: 'buck', pen: penBuck, initState: 'drink', isExtra: true });
  spawnGoat({ x: 3.88, z: -1.32, rotY: -2.1, role: 'juvenile', pen: penBuck, initState: 'rest', isExtra: true });
  // Yard goats safely clear of ramp walls (right yard + left yard)
  spawnGoat({ x: 5.18, z: 4.85, rotY: -0.85, role: 'mother', pen: penYard, initState: 'nurse', isExtra: true, kidIndex: 24 });
  spawnGoat({ x: 5.45, z: 4.45, rotY: -2.1, role: 'kid', pen: penYard, initState: 'follow', motherIndex: 23, isExtra: true });
  spawnGoat({ x: 6.42, z: 3.65, rotY: -0.6, role: 'juvenile', pen: penYard, initState: 'walk', isExtra: true });
  spawnGoat({ x: 1.22, z: 5.15, rotY: 0.55, role: 'kid', pen: penYardLeft, initState: 'hop', motherIndex: 23, isExtra: true });
  spawnGoat({ x: 5.75, z: 5.85, rotY: -0.4, role: 'kid', pen: penYard, initState: 'alert', motherIndex: 23, isExtra: true });

  // Helper: pick next organic, non-repeating AI state & target waypoint inside goat's pen
  const chooseNextAIState = (g: GoatEntry) => {
    const r = g.rng();
    g.stateElapsed = 0;

    if (g.state === 'ramp') {
      g.stateTimer = 999;
      return;
    }

    if (g.appearance.age === 'kid') {
      if (r < 0.36 && g.motherIndex !== null && goats[g.motherIndex]) {
        g.state = 'follow';
        g.stateTimer = 3.2 + g.rng() * 3.8;
      } else if (r < 0.68) {
        g.state = 'hop';
        g.stateTimer = 2.8 + g.rng() * 3.6;
      } else if (r < 0.86) {
        g.state = 'rest';
        g.stateTimer = 4.5 + g.rng() * 5.0;
      } else {
        g.state = 'alert';
        g.stateTimer = 2.2 + g.rng() * 2.5;
      }
      return;
    }

    if (g.appearance.isMother && g.kidIndex !== null && r < 0.28) {
      g.state = 'nurse';
      g.stateTimer = 4.2 + g.rng() * 4.5;
      return;
    }

    const safe = getSafeBounds(g.pen, g.reachRadius);
    if (r < 0.28 && g.pen.troughZs.length > 0) {
      g.state = 'eat';
      const rawTz = g.pen.troughZs[Math.floor(g.rng() * g.pen.troughZs.length)];
      const tz = clamp(rawTz, safe.minZ, safe.maxZ);
      const tx = safe.minX + g.rng() * Math.max(0.01, safe.maxX - safe.minX);
      g.targetPos.set(tx, g.pen.floorY, tz);
      g.targetYaw = rawTz > 0 ? 0 : Math.PI;
      g.stateTimer = 4.0 + g.rng() * 5.5;
    } else if (r < 0.44 && g.pen.bucketPoints.length > 0) {
      g.state = 'drink';
      const bp = g.pen.bucketPoints[Math.floor(g.rng() * g.pen.bucketPoints.length)];
      g.lastDrinkBucket = bp;
      const offsetAng = (g.rng() - 0.5) * 1.4;
      const tx = clamp(bp.x + Math.cos(offsetAng) * 0.58, safe.minX, safe.maxX);
      const tz = clamp(bp.z + Math.sin(offsetAng) * 0.58, safe.minZ, safe.maxZ);
      g.targetPos.set(tx, g.pen.floorY, tz);
      g.targetYaw = Math.atan2(bp.x - tx, bp.z - tz);
      g.stateTimer = 3.2 + g.rng() * 3.8;
    } else if (r < 0.66) {
      g.state = 'rest';
      g.stateTimer = 5.5 + g.rng() * 6.5;
    } else if (r < 0.88) {
      g.state = 'walk';
      const tx = safe.minX + g.rng() * Math.max(0.01, safe.maxX - safe.minX);
      const tz = safe.minZ + g.rng() * Math.max(0.01, safe.maxZ - safe.minZ);
      g.targetPos.set(tx, g.pen.floorY, tz);
      g.stateTimer = 3.6 + g.rng() * 4.4;
    } else {
      g.state = 'alert';
      g.stateTimer = 2.6 + g.rng() * 3.2;
    }
  };

  // =========================================================================
  // LEAD YOUNG ENTREPRENEUR (Lead_GoatFarmer)
  // =========================================================================
  const farmerGroup = new THREE.Group();
  farmerGroup.name = 'Lead_GoatFarmer';
  farmerGroup.position.set(-2.35, 0.02, 3.85);
  farmerGroup.rotation.y = 0.42;
  root.add(farmerGroup);

  const skinMat = makeMat('#C88D68', 0.8, 0.02);
  const hairMat = makeMat('#1E1B1A', 0.84, 0.02);
  const shirtMat = makeMat('#1B7F80', 0.82, 0.03);
  const trousersMat = makeMat('#384654', 0.86, 0.03);
  const lungiMat = makeMat('#2B5B78', 0.88, 0.02, plaidLungiTex ? { map: plaidLungiTex } : {});
  const bootMat = makeMat('#2A332E', 0.62, 0.08);

  const legsTrousers = new THREE.Group();
  const legsLungi = new THREE.Group();
  for (const sx of [-0.125, 0.125]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.68, 10), trousersMat);
    leg.position.set(sx, 0.56, 0);
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.28, 10), bootMat);
    boot.position.set(sx, 0.16, 0);
    boot.castShadow = true;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), bootMat);
    foot.position.set(sx, 0.045, 0.055);
    legsTrousers.add(leg, boot, foot);
    legsLungi.add(boot.clone(), foot.clone());
  }
  const lungiWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.66, 14), lungiMat);
  lungiWrap.position.y = 0.58;
  lungiWrap.castShadow = true;
  legsLungi.add(lungiWrap);
  legsLungi.visible = false;
  farmerGroup.add(legsTrousers, legsLungi);

  const fTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.215, 0.34, 8, 14), shirtMat);
  fTorso.scale.set(1.06, 1.0, 0.78);
  fTorso.position.y = 1.18;
  fTorso.castShadow = true;
  farmerGroup.add(fTorso);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.028, 6, 12), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.48;
  farmerGroup.add(collar);

  const fHead = new THREE.Group();
  fHead.position.y = 1.66;
  const fNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.14, 8), skinMat);
  fNeck.position.y = -0.14;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), skinMat);
  skull.scale.set(0.95, 1.05, 0.96);
  skull.castShadow = true;
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.196, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 0.02, -0.02);
  hairCap.rotation.x = -0.18;
  const fEyeMat = makeMat('#18181A', 0.3, 0.05);
  for (const ex of [-0.064, 0.064]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), fEyeMat);
    e.position.set(ex, 0.018, 0.165);
    fHead.add(e);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.01, 5, 10, Math.PI), makeMat('#7E3F35', 0.7, 0.02));
  smile.position.set(0, -0.045, 0.164);
  smile.rotation.z = Math.PI;
  fHead.add(fNeck, skull, hairCap, smile);
  farmerGroup.add(fHead);

  const buildArm = (side: 1 | -1) => {
    const piv = new THREE.Group();
    piv.position.set(side * 0.285, 1.38, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.24, 9), shirtMat);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.34, 9), skinMat);
    fore.position.set(0, -0.34, 0.04);
    fore.rotation.x = -0.32;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
    hand.position.set(0, -0.5, 0.1);
    piv.add(sleeve, fore, hand);
    return piv;
  };
  const armL = buildArm(1);
  const armR = buildArm(-1);
  farmerGroup.add(armL, armR);

  const grassProp = new THREE.Group();
  const gpCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.05, 10), choppedGrassMat);
  gpCyl.rotation.z = Math.PI / 2;
  const gpRope = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.024, 6, 12), strawMat);
  gpRope.rotation.y = Math.PI / 2;
  grassProp.add(gpCyl, gpRope);
  grassProp.position.set(0, 1.05, 0.36);
  grassProp.rotation.y = 0.25;
  farmerGroup.add(grassProp);

  const vaccineProp = new THREE.Group();
  vaccineProp.position.set(-0.24, 1.18, 0.36);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), makeMat('#E6F4FA', 0.28, 0.06, { transparent: true, opacity: 0.85 }));
  barrel.rotation.x = Math.PI / 2;
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10), makeMat('#40B6E6', 0.35, 0.04));
  liquid.rotation.x = Math.PI / 2;
  liquid.position.z = 0.02;
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), makeMat('#2F83A8', 0.4, 0.1));
  plunger.rotation.x = Math.PI / 2;
  plunger.position.z = -0.14;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 6), makeMat('#CFD8DF', 0.3, 0.6));
  needle.rotation.x = Math.PI / 2;
  needle.position.z = 0.16;
  const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.13, 10), makeMat('#F4EFE4', 0.48, 0.05));
  vial.position.set(0.46, -0.04, 0.02);
  const vialCap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), makeMat('#E24C4B', 0.42, 0.1));
  vialCap.position.set(0.46, 0.04, 0.02);
  vaccineProp.add(barrel, liquid, plunger, needle, vial, vialCap);
  vaccineProp.visible = false;
  farmerGroup.add(vaccineProp);

  // =========================================================================
  // WEATHER VFX: FALLING MONSOON RAIN STREAKS (InstancedMesh)
  // =========================================================================
  const rainCount = 340;
  const rainInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 1.35, 4), rainMat, rainCount);
  rainInst.name = 'Weather_MonsoonRain';
  rainInst.frustumCulled = false;
  const rainSeeds: Array<{ x: number; y: number; z: number; speed: number }> = [];
  const rRng = seededRandom(909);
  for (let i = 0; i < rainCount; i++) {
    rainSeeds.push({ x: (rRng() - 0.5) * 34, y: rRng() * 18, z: (rRng() - 0.5) * 28, speed: 13.5 + rRng() * 4.5 });
  }
  rainInst.visible = false;
  root.add(rainInst);

  // =========================================================================
  // WEATHER VFX: ROOF EAVE RAIN RUNOFF STREAMS (InstancedMesh)
  // =========================================================================
  const runoffCount = 72;
  const runoffInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.018, 0.42, 4), rainMat, runoffCount);
  runoffInst.name = 'Weather_RoofRunoff';
  runoffInst.frustumCulled = false;
  const runoffSeeds: Array<{ x: number; side: 1 | -1; phase: number; speed: number }> = [];
  const eaveRng = seededRandom(1103);
  for (let i = 0; i < runoffCount; i++) {
    runoffSeeds.push({
      x: (eaveRng() - 0.5) * (roofW - 0.6),
      side: i % 2 === 0 ? 1 : -1,
      phase: eaveRng(),
      speed: 2.2 + eaveRng() * 1.1,
    });
  }
  runoffInst.visible = false;
  root.add(runoffInst);
  const eaveY = ridgeY - Math.sin(roofAngle) * roofSlopeLen;
  const eaveZ = Math.cos(roofAngle) * roofSlopeLen;

  // =========================================================================
  // CAMERA SHOT CHOREOGRAPHY (8 Vertical 9:16 Shots, Exact Loop Err === 0)
  // =========================================================================
  const SHOT_1_START: MachaCameraPose = {
    position: new THREE.Vector3(0.2, 1.85, 8.8),
    target: new THREE.Vector3(0.1, 1.75, 0.7),
    fov: 46,
  };
  const SHOT_1_END: MachaCameraPose = {
    position: new THREE.Vector3(2.8, 5.2, 18.6),
    target: new THREE.Vector3(-0.4, 2.0, 0.3),
    fov: 47,
  };

  let activeShot: MachaShotId = initialConfig.shot;
  let activeShotT = 0;

  const setShotProgress = (shot: MachaShotId, t: number) => {
    activeShot = shot;
    activeShotT = clamp01(t);
  };

  const getShotCamera = (shot: MachaShotId, tRaw: number): MachaCameraPose => {
    const t = clamp01(tRaw);
    switch (shot) {
      case 'overview':
        return {
          position: new THREE.Vector3(4.5, 7.2, 20.4),
          target: new THREE.Vector3(-0.8, 1.8, 0.4),
          fov: 46,
        };
      case 'shot-1':
        // 0:00–0:04 · Hook & Perfect Loop Anchor: low-angle hero goats -> fast zoom-out + crane rise
        return lerpPose(SHOT_1_START, SHOT_1_END, easeOutCubic(t));
      case 'shot-2':
        // 0:04–0:09 · Ground-Level Rain Problem: tilted down at muddy puddles, slow lateral X-axis pan
        return lerpPose(
          { position: new THREE.Vector3(-1.4, 1.12, 8.6), target: new THREE.Vector3(-0.6, 0.28, 4.6), fov: 42 },
          { position: new THREE.Vector3(5.8, 1.18, 9.0), target: new THREE.Vector3(5.2, 0.34, 4.6), fov: 42 },
          t
        );
      case 'shot-3':
        // 0:09–0:14 · Elevated Macha Reveal: diagonal 3/4 tilt-up from clean ground/pillars to slatted floor
        return lerpPose(
          { position: new THREE.Vector3(8.6, 0.85, 8.4), target: new THREE.Vector3(1.8, 0.48, 1.2), fov: 44 },
          { position: new THREE.Vector3(8.2, 3.1, 8.8), target: new THREE.Vector3(1.6, 1.85, 0.8), fov: 44 },
          easeInOutCubic(t)
        );
      case 'shot-4':
        // 0:14–0:18 · Under-Floor Hygiene Cut-Away: tight close-up below slats, gentle Z-axis push-in
        return lerpPose(
          { position: new THREE.Vector3(-0.55, 0.72, 6.2), target: new THREE.Vector3(0.0, 0.96, 0.0), fov: 48 },
          { position: new THREE.Vector3(-0.35, 0.78, 3.85), target: new THREE.Vector3(0.0, 1.05, -0.4), fov: 46 },
          easeInOutCubic(t)
        );
      case 'shot-5': {
        // 0:18–0:23 · Mother & Baby Goats Nursery Pen: eye-level 19° orbital arc inside the pen
        const centerX = -3.32;
        const centerZ = -0.35;
        const radius = 2.15;
        const startAng = THREE.MathUtils.degToRad(-11);
        const endAng = THREE.MathUtils.degToRad(8);
        const ang = startAng + (endAng - startAng) * smoothstep(t);
        return {
          position: new THREE.Vector3(
            centerX + Math.sin(ang) * radius,
            1.86 + 0.06 * smoothstep(t),
            centerZ + Math.cos(ang) * radius
          ),
          target: new THREE.Vector3(centerX, 1.56, centerZ),
          fov: 42,
        };
      }
      case 'shot-6':
        // 0:23–0:28 · Napier Grass Harvest & Chaff Cutter: whip-pan right following farmer
        return lerpPose(
          { position: new THREE.Vector3(-14.2, 2.55, 8.8), target: new THREE.Vector3(-11.2, 1.55, 0.4), fov: 44 },
          { position: new THREE.Vector3(-5.0, 2.42, 11.2), target: new THREE.Vector3(-5.6, 1.4, 4.4), fov: 42 },
          easeWhipPan(t)
        );
      case 'shot-7': {
        // 0:28–0:33 · Feeding Trough dolly (0..0.62) -> crisp quick cut to vaccination close-up (0.62..1.0)
        if (t < 0.62) {
          const u = t / 0.62;
          return lerpPose(
            { position: new THREE.Vector3(-4.6, 2.28, 4.45), target: new THREE.Vector3(-0.2, 1.65, 2.25), fov: 40 },
            { position: new THREE.Vector3(1.5, 2.22, 4.35), target: new THREE.Vector3(-0.3, 1.65, 2.2), fov: 40 },
            u
          );
        }
        const v = (t - 0.62) / 0.38;
        const cutPose = lerpPose(
          { position: new THREE.Vector3(1.08, 1.34, 7.25), target: new THREE.Vector3(0.86, 0.92, 5.02), fov: 38 },
          { position: new THREE.Vector3(0.98, 1.28, 6.75), target: new THREE.Vector3(0.86, 0.92, 5.02), fov: 38 },
          v
        );
        return { ...cutPose, instantCut: v < 0.08 };
      }
      case 'shot-8':
        // 0:33–End · Thriving Farm aerial establishing -> rapid smooth dive-in matching exact SHOT_1_START
        return lerpPose(
          { position: new THREE.Vector3(16.0, 14.5, 29.5), target: new THREE.Vector3(-1.5, 1.4, -0.5), fov: 48 },
          SHOT_1_START,
          easeInOutCubic(t)
        );
    }
  };

  // =========================================================================
  // CONFIG APPLICATION
  // =========================================================================
  let currentConfig: MachaGoatFarmConfig = { ...initialConfig };
  let activeWeather: MachaWeatherId = initialConfig.weather;

  const applyWeather = (weather: MachaWeatherId) => {
    activeWeather = weather;
    const isRain = weather === 'monsoon';
    yardMat.map = isRain ? wetMudTex ?? yardMat.map : dryYardTex ?? yardMat.map;
    yardMat.color.set(isRain ? '#5D4632' : '#C9AC7B');
    yardMat.roughness = isRain ? 0.22 : 0.92;
    yardMat.metalness = isRain ? 0.08 : 0.02;
    yardMat.needsUpdate = true;
    slatMat.roughness = 0.86;
    slatMat.color.set('#C48F59');
    puddleGroup.visible = isRain;
    rainInst.visible = isRain;
    runoffInst.visible = isRain && roofGroup.visible;
    skyDomeMat.color.set(isRain ? '#9DB4C6' : '#72C2EE');
    cloudMat.color.set(isRain ? '#DCE6EE' : '#FFFFFF');
    cloudMat.opacity = isRain ? 0.88 : 0.94;
  };

  const applyFarmerStyle = (
    shirt: MachaShirtId,
    bottom: MachaBottomId,
    prop: MachaPropId,
    visible: boolean
  ) => {
    farmerGroup.visible = visible;
    shirtMat.color.set(shirt === 'teal' ? '#1B7F80' : '#E87822');
    legsTrousers.visible = bottom === 'trousers';
    legsLungi.visible = bottom === 'lungi';
    grassProp.visible = prop === 'grass-bundle';
    vaccineProp.visible = prop === 'vaccine';
  };

  const applyConfig = (config: MachaGoatFarmConfig) => {
    currentConfig = { ...config };
    activeShot = config.shot;
    roofGroup.visible = config.showRoof;
    applyWeather(config.weather);
    applyFarmerStyle(config.farmerShirt, config.farmerBottom, config.farmerProp, config.showFarmer);
    const hs = clamp(config.herdScale, 0.35, 1.5);
    const showExtras = hs >= 0.72;
    for (const g of goats) {
      if (g.isExtra) {
        g.group.visible = showExtras;
        g.group.scale.setScalar(g.appearance.scale * (0.85 + 0.15 * hs));
      } else {
        g.group.visible = true;
        g.group.scale.setScalar(g.appearance.scale * (0.94 + 0.06 * hs));
      }
    }
  };

  applyConfig(initialConfig);

  // =========================================================================
  // ORGANIC, NON-LOOPING AI UPDATE LOOP
  // =========================================================================
  const update = (elapsed: number, rawDt: number) => {
    const dt = clamp(rawDt, 0, 0.08);

    // 1. Napier grass sway
    for (let i = 0; i < stalkData.length; i++) {
      const d = stalkData[i];
      const sway = Math.sin(elapsed * 1.4 + d.phase) * 0.055;
      dummy.position.set(d.x, 0.18, d.z);
      dummy.rotation.set(d.tiltX + sway * 0.5, d.phase, d.tiltZ + sway);
      dummy.scale.set(1, d.h, 1);
      dummy.updateMatrix();
      stalkInst.setMatrixAt(i, dummy.matrix);
      bladeInst.setMatrixAt(i, dummy.matrix);
    }
    stalkInst.instanceMatrix.needsUpdate = true;
    bladeInst.instanceMatrix.needsUpdate = true;

    // 2. Chaff cutter flywheel
    cutterWheel.rotation.x = elapsed * 2.1;

    // 3. Flying sky birds
    for (const b of birds) {
      const a = b.angle + elapsed * b.speed;
      b.group.position.set(
        b.centerX + Math.cos(a) * b.radius,
        b.height + Math.sin(elapsed * 0.9 + b.phase) * 0.55,
        b.centerZ + Math.sin(a) * (b.radius * 0.7)
      );
      b.group.rotation.y = -a;
      const flap = Math.sin(elapsed * 6.5 + b.phase) * 0.52;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // 4. Clouds drift
    cloudGroup.position.x = Math.sin(elapsed * 0.06) * 6.0;

    // 5. Monsoon rain streaks & tin-roof eave runoff streams
    if (activeWeather === 'monsoon') {
      for (let i = 0; i < rainCount; i++) {
        const rs = rainSeeds[i];
        const y = ((rs.y - elapsed * rs.speed) % 18 + 18) % 18;
        dummy.position.set(rs.x - (18 - y) * 0.08, y, rs.z);
        dummy.rotation.set(0, 0, -0.14);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rainInst.setMatrixAt(i, dummy.matrix);
      }
      rainInst.instanceMatrix.needsUpdate = true;

      runoffInst.visible = roofGroup.visible;
      if (roofGroup.visible) {
        for (let i = 0; i < runoffCount; i++) {
          const rf = runoffSeeds[i];
          const drop = (rf.phase + elapsed * rf.speed) % 1.0;
          const y = eaveY - drop * (eaveY - 0.1);
          const zOut = rf.side * (eaveZ + 0.08 + drop * 0.16);
          dummy.position.set(rf.x, y, zOut);
          dummy.rotation.set(rf.side * 0.08, 0, 0);
          dummy.scale.set(1, 0.7 + drop * 0.85, 1);
          dummy.updateMatrix();
          runoffInst.setMatrixAt(i, dummy.matrix);
        }
        runoffInst.instanceMatrix.needsUpdate = true;
      }
    } else {
      runoffInst.visible = false;
    }

    // 6. Organic Stateful AI Behaviors for every individual goat
    for (const g of goats) {
      if (!g.group.visible) continue;

      g.stateElapsed += dt;
      g.stateTimer -= dt;
      if (g.stateTimer <= 0 && dt > 0) {
        chooseNextAIState(g);
      }

      // Independent organic ear flicks & tail swishes
      g.earTwitchTimer -= dt;
      let twitch = 0;
      if (g.earTwitchTimer <= 0) {
        twitch = (g.rng() - 0.5) * 0.45;
        if (g.earTwitchTimer < -0.18) g.earTwitchTimer = 1.2 + g.rng() * 3.8;
      }
      g.earL.rotation.x = 0.12 + twitch;
      g.earR.rotation.x = 0.12 - twitch * 0.7;
      g.tailPivot.rotation.z = Math.sin(elapsed * (1.8 + (g.index % 5) * 0.35) + g.seed) * 0.18;

      // Smoothly transition lying down / standing up posture
      const targetRest = g.state === 'rest' ? 1 : 0;
      g.restBlend += (targetRest - g.restBlend) * (dt > 0 ? Math.min(1, dt * 2.2) : 0);
      const restB = g.restBlend;
      g.bodyRoot.position.y = g.standBodyY + (g.restBodyY - g.standBodyY) * restB;

      // Subtle breathing rib expansion (+ shiver tremor on muddy ground-level goats in monsoon rain!)
      const breath = 1 + Math.sin(elapsed * (1.5 + (g.index % 4) * 0.25) + g.seed) * 0.018;
      const isShivering = activeWeather === 'monsoon' && g.pen.floorY < 0.2 && g.state !== 'ramp';
      g.bodyRoot.scale.set(breath, 1, 1);
      g.bodyRoot.position.x = isShivering ? Math.sin(elapsed * 32 + g.seed * 7.1) * 0.014 : 0;

      let movingSpeed = 0;
      const safe = getSafeBounds(g.pen, g.reachRadius);
      const moveTowards = (tx: number, tz: number, speed: number): boolean => {
        const clampedTx = clamp(tx, safe.minX, safe.maxX);
        const clampedTz = clamp(tz, safe.minZ, safe.maxZ);
        const dx = clampedTx - g.group.position.x;
        const dz = clampedTz - g.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.08) return true;
        const desiredYaw = Math.atan2(dx, dz);
        g.group.rotation.y = lerpAngle(g.group.rotation.y, desiredYaw, dt > 0 ? Math.min(1, dt * 4.0) : 0);
        const step = Math.min(dist, speed * dt);
        g.group.position.x = clamp(g.group.position.x + (dx / dist) * step, safe.minX, safe.maxX);
        g.group.position.z = clamp(g.group.position.z + (dz / dist) * step, safe.minZ, safe.maxZ);
        movingSpeed = speed;
        return dist < 0.14;
      };

      // Random look-around head turns (never robotic!)
      g.lookTimer -= dt;
      if (g.lookTimer <= 0 && dt > 0) {
        g.lookTargetYaw = (g.rng() - 0.5) * 0.85;
        g.lookTimer = 1.6 + g.rng() * 3.6;
      }

      if (g.state === 'eat') {
        const arrived = moveTowards(g.targetPos.x, g.targetPos.z, 0.58);
        if (arrived) {
          g.group.rotation.y = lerpAngle(g.group.rotation.y, g.targetYaw, dt * 3.5);
          const chew = Math.sin(elapsed * (5.2 + (g.index % 3)) + g.seed);
          // Graze cleanly above trough/rail rim so snout & horns never pierce wood!
          g.neckPivot.rotation.x = 0.42 + chew * 0.04;
          g.headPivot.rotation.x = 0.24 - chew * 0.05;
          g.jawPivot.rotation.x = Math.max(0, chew * 0.22);
        } else {
          g.neckPivot.rotation.x = 0.18;
          g.headPivot.rotation.x = 0.05;
        }
      } else if (g.state === 'drink') {
        const arrived = moveTowards(g.targetPos.x, g.targetPos.z, 0.55);
        if (arrived) {
          g.group.rotation.y = lerpAngle(g.group.rotation.y, g.targetYaw, dt * 3.5);
          const sip = Math.sin(elapsed * 3.4 + g.seed);
          g.neckPivot.rotation.x = 0.56 + sip * 0.04;
          g.headPivot.rotation.x = 0.22;
          g.jawPivot.rotation.x = Math.max(0, sip * 0.12);
        } else {
          g.neckPivot.rotation.x = 0.16;
        }
      } else if (g.state === 'rest') {
        g.neckPivot.rotation.x = 0.08 + Math.sin(elapsed * 0.8 + g.seed) * 0.05;
        g.headPivot.rotation.y += (g.lookTargetYaw * 0.65 - g.headPivot.rotation.y) * Math.min(1, dt * 1.8);
        g.headPivot.rotation.x = 0.06;
        g.jawPivot.rotation.x = Math.max(0, Math.sin(elapsed * 2.1 + g.seed) * 0.06); // occasional cud chew
      } else if (g.state === 'walk') {
        if (moveTowards(g.targetPos.x, g.targetPos.z, 0.62)) {
          chooseNextAIState(g);
        }
        g.neckPivot.rotation.x = 0.14;
        g.headPivot.rotation.y += (g.lookTargetYaw * 0.4 - g.headPivot.rotation.y) * Math.min(1, dt * 2.2);
      } else if (g.state === 'nurse') {
        g.neckPivot.rotation.x = 0.12;
        g.headPivot.rotation.x = 0.08;
        g.headPivot.rotation.y += (g.lookTargetYaw * 0.5 - g.headPivot.rotation.y) * Math.min(1, dt * 1.6);
        g.jawPivot.rotation.x = 0;
      } else if (g.state === 'follow') {
        const mom = g.motherIndex !== null ? goats[g.motherIndex] : null;
        if (mom) {
          // Approach mother's udder side to nurse/follow closely!
          const sideX = mom.group.position.x + Math.cos(mom.group.rotation.y) * 0.34;
          const sideZ = mom.group.position.z - Math.sin(mom.group.rotation.y) * 0.25;
          const arrived = moveTowards(sideX, sideZ, 0.85);
          if (arrived && mom.state === 'nurse') {
            g.neckPivot.rotation.x = -0.22;
            g.headPivot.rotation.x = -0.15;
            g.tailPivot.rotation.z = Math.sin(elapsed * 14 + g.seed) * 0.34; // happy nursing tail wag!
          } else {
            g.neckPivot.rotation.x = 0.12;
            g.headPivot.rotation.x = 0.02;
          }
        }
      } else if (g.state === 'hop') {
        // Spontaneous irregular playful hops (NOT locked to a repeating sine loop!)
        if (g.hopAirTime > 0) {
          g.hopAirTime -= dt;
          const phase = clamp01(g.hopAirTime / 0.48);
          const airY = Math.sin(phase * Math.PI) * g.hopHeight;
          g.group.position.y = g.pen.floorY + g.baseYOffset + airY;
          g.legs.fl.hip.rotation.x = -0.55 * phase;
          g.legs.fr.hip.rotation.x = -0.45 * phase;
          g.legs.bl.hip.rotation.x = 0.55 * phase;
          g.legs.br.hip.rotation.x = 0.48 * phase;
          g.headPivot.rotation.x = -0.16;
        } else {
          g.group.position.y = g.pen.floorY + g.baseYOffset;
          g.hopCooldown -= dt;
          if (g.hopCooldown <= 0 && dt > 0) {
            g.hopAirTime = 0.48;
            g.hopCooldown = 1.2 + g.rng() * 2.6;
            g.hopHeight = 0.18 + g.rng() * 0.16;
            g.group.rotation.y += (g.rng() - 0.5) * 0.8;
          }
          g.neckPivot.rotation.x = 0.08;
        }
      } else if (g.state === 'ramp') {
        const osc = Math.sin(elapsed * 0.42 + g.seed) * 0.62;
        const z = clamp(3.95 + osc, RAMP_Z_START + 0.45, RAMP_Z_END - 0.65);
        g.group.position.set(RAMP_X_CENTER, getRampHeightAtZ(z), z);
        movingSpeed = 0.35;
      } else {
        // alert
        g.neckPivot.rotation.x = -0.05;
        g.headPivot.rotation.x = 0.04;
        g.headPivot.rotation.y += (g.lookTargetYaw - g.headPivot.rotation.y) * Math.min(1, dt * 2.0);
        g.jawPivot.rotation.x = 0;
      }

      // Jointed leg articulation (folded when resting, diagonal 4-beat gait when walking!)
      if (g.state !== 'hop' || g.hopAirTime <= 0) {
        if (restB > 0.04) {
          const fold = restB;
          g.legs.fl.hip.rotation.x = -1.25 * fold;
          g.legs.fl.knee.rotation.x = 2.15 * fold;
          g.legs.fr.hip.rotation.x = -1.2 * fold;
          g.legs.fr.knee.rotation.x = 2.1 * fold;
          g.legs.bl.hip.rotation.x = 1.15 * fold;
          g.legs.bl.knee.rotation.x = -2.05 * fold;
          g.legs.br.hip.rotation.x = 1.2 * fold;
          g.legs.br.knee.rotation.x = -2.1 * fold;
        } else if (movingSpeed > 0.05) {
          g.walkPhase += dt * (4.5 + movingSpeed * 3.5);
          const s1 = Math.sin(g.walkPhase);
          const s2 = Math.sin(g.walkPhase + Math.PI);
          g.legs.fl.hip.rotation.x = s1 * 0.36;
          g.legs.fl.knee.rotation.x = Math.max(0, -s1) * 0.42;
          g.legs.br.hip.rotation.x = s1 * 0.34;
          g.legs.br.knee.rotation.x = -Math.max(0, -s1) * 0.38;

          g.legs.fr.hip.rotation.x = s2 * 0.36;
          g.legs.fr.knee.rotation.x = Math.max(0, -s2) * 0.42;
          g.legs.bl.hip.rotation.x = s2 * 0.34;
          g.legs.bl.knee.rotation.x = -Math.max(0, -s2) * 0.38;
        } else {
          const relax = dt > 0 ? Math.min(1, dt * 6) : 1;
          for (const leg of [g.legs.fl, g.legs.fr, g.legs.bl, g.legs.br]) {
            leg.hip.rotation.x *= 1 - relax;
            leg.knee.rotation.x *= 1 - relax;
          }
        }
      }
    }

    // 7. Lead Farmer friendly idle, Shot 6 Napier grass harvest walk & Shot 7 vaccine close-up
    if (farmerGroup.visible) {
      fHead.rotation.y = Math.sin(elapsed * 0.9) * 0.14;
      fHead.rotation.x = Math.sin(elapsed * 1.4) * 0.04;

      const isShot6Walk = activeShot === 'shot-6';
      const isShot7Vax = activeShot === 'shot-7' && activeShotT >= 0.62;

      if (isShot6Walk) {
        // Walk carrying fresh Napier grass bundle from field edge -> chaff cutter -> feeding trough side
        const u = clamp01(activeShotT);
        const fx = u < 0.5
          ? THREE.MathUtils.lerp(-9.6, -7.2, u * 2)
          : THREE.MathUtils.lerp(-7.2, -4.1, (u - 0.5) * 2);
        const fz = u < 0.5
          ? THREE.MathUtils.lerp(3.55, 6.85, u * 2)
          : THREE.MathUtils.lerp(6.85, 5.25, (u - 0.5) * 2);
        farmerGroup.position.set(fx, 0.02 + Math.abs(Math.sin(elapsed * 7.0)) * 0.04, fz);
        farmerGroup.rotation.y = u < 0.5 ? 0.62 : 1.98;
        grassProp.visible = true;
        vaccineProp.visible = false;
        const stride = Math.sin(elapsed * 7.0) * 0.28;
        legsTrousers.rotation.x = stride * 0.25;
        legsLungi.rotation.x = stride * 0.15;
        armL.rotation.x = -0.92 + Math.sin(elapsed * 7.0) * 0.08;
        armR.rotation.x = -0.92 + Math.sin(elapsed * 7.0) * 0.08;
        grassProp.position.y = 1.08 + Math.abs(Math.sin(elapsed * 7.0)) * 0.04;
      } else if (isShot7Vax) {
        // Clean close-up next to yard kid administering vaccine dose
        farmerGroup.position.set(0.48, 0.02, 4.95);
        farmerGroup.rotation.y = 1.28;
        grassProp.visible = false;
        vaccineProp.visible = true;
        legsTrousers.rotation.x = 0;
        legsLungi.rotation.x = 0;
        fHead.rotation.x = 0.24;
        fHead.rotation.y = Math.sin(elapsed * 1.4) * 0.06;
        armR.rotation.x = -1.18 + Math.sin(elapsed * 2.4) * 0.06;
        armL.rotation.x = -0.92 + Math.sin(elapsed * 1.8) * 0.04;
        vaccineProp.position.set(-0.22, 1.02 + Math.sin(elapsed * 2.4) * 0.02, 0.42);
        const vaxKid = goats[26];
        if (vaxKid) {
          vaxKid.group.visible = true;
          vaxKid.group.position.set(1.22, vaxKid.pen.floorY + vaxKid.baseYOffset, 5.15);
          vaxKid.group.rotation.y = -1.25;
          vaxKid.neckPivot.rotation.x = -0.02;
          vaxKid.headPivot.rotation.y = -0.18;
        }
      } else {
        farmerGroup.position.set(-2.35, 0.02, 3.85);
        farmerGroup.rotation.y = 0.42;
        legsTrousers.rotation.x = 0;
        legsLungi.rotation.x = 0;
        const showGrass = currentConfig.farmerProp === 'grass-bundle';
        grassProp.visible = showGrass;
        vaccineProp.visible = !showGrass;
        if (showGrass) {
          armL.rotation.x = -0.85 + Math.sin(elapsed * 2.0) * 0.08;
          armR.rotation.x = -0.85 + Math.sin(elapsed * 2.0) * 0.08;
          grassProp.position.y = 1.05 + Math.sin(elapsed * 2.0) * 0.035;
        } else {
          armR.rotation.x = -0.95 + Math.sin(elapsed * 2.2) * 0.06;
          armL.rotation.x = -0.78 + Math.sin(elapsed * 1.6) * 0.05;
          vaccineProp.position.set(-0.24, 1.18 + Math.sin(elapsed * 2.2) * 0.025, 0.36);
        }
      }
    }
  };

  // =========================================================================
  // EXPORT PBR NORMALIZATION & DISPOSAL
  // =========================================================================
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
    goatCount: goats.length,
    heroGoatCount: goats.filter((g) => g.isHero).length,
    kidCount: goats.filter((g) => g.appearance.age === 'kid').length,
    uniqueGoatSignatures: new Set(goats.map((g) => g.appearance.signature)).size,
    behaviorStatesActive: Array.from(new Set(goats.map((g) => g.state))).sort(),
    groundRoughness: yardMat.roughness,
    slatRoughness: slatMat.roughness,
    rainVisible: rainInst.visible,
    roofVisible: roofGroup.visible,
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
    setShotProgress,
    update,
    getShotCamera,
    setExportPBRMode,
    getStats,
    dispose,
  };
}
