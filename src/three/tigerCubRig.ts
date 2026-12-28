import * as THREE from 'three';
import type { TigerCubAnimationId, TigerCubConfig, TigerFurId } from '../types/studio';

export interface TigerCubController {
  root: THREE.Group;
  applyConfig: (config: TigerCubConfig) => void;
  update: (elapsedSec: number, dt: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

interface CubPalette {
  base: string;
  backShade: string;
  cream: string;
  stripe: string;
  earInner: string;
  nose: string;
  eyeIris: string;
  pawPad: string;
  claw: string;
  mouthInner: string;
  tongue: string;
}

// Authentic wild tiger cub (3–5 months old) pelage palettes — natural tawny hues, muted terracotta noses, dark charcoal pads
const CUB_PALETTES: Record<TigerFurId, CubPalette> = {
  bengal: {
    base: '#DE782B',
    backShade: '#B6581A',
    cream: '#F6EBD9',
    stripe: '#1E1714',
    earInner: '#E7CCB6',
    nose: '#A3554E',
    eyeIris: '#D99E2C',
    pawPad: '#2B221F',
    claw: '#F1EADB',
    mouthInner: '#411A1E',
    tongue: '#C45B60',
  },
  siberian: {
    base: '#DCAA62',
    backShade: '#B98541',
    cream: '#F8F1E5',
    stripe: '#34251C',
    earInner: '#EFE0CE',
    nose: '#B66F64',
    eyeIris: '#CFA948',
    pawPad: '#362D28',
    claw: '#F3EDE0',
    mouthInner: '#481F24',
    tongue: '#CE6A6E',
  },
  white: {
    base: '#EFEBE3',
    backShade: '#D6CFC2',
    cream: '#FAF8F4',
    stripe: '#3B3634',
    earInner: '#E8D5CD',
    nose: '#BC7C7C',
    eyeIris: '#6EB0D8',
    pawPad: '#443E3C',
    claw: '#F6F3EC',
    mouthInner: '#522932',
    tongue: '#D67B82',
  },
  golden: {
    base: '#E7B162',
    backShade: '#C68C3E',
    cream: '#FAF2E4',
    stripe: '#87481F',
    earInner: '#F3DFC9',
    nose: '#BD7262',
    eyeIris: '#D59E36',
    pawPad: '#52382B',
    claw: '#F5EFE2',
    mouthInner: '#4D2328',
    tongue: '#D16C70',
  },
  sumatran: {
    base: '#D16720',
    backShade: '#A94B12',
    cream: '#F2E5D0',
    stripe: '#191412',
    earInner: '#E6CCB6',
    nose: '#9D4D47',
    eyeIris: '#CE9224',
    pawPad: '#2A201D',
    claw: '#EFE8DB',
    mouthInner: '#3E181D',
    tongue: '#BC5359',
  },
  malayan: {
    base: '#D97426',
    backShade: '#B45616',
    cream: '#F5E8D6',
    stripe: '#201916',
    earInner: '#EBD1BC',
    nose: '#A85850',
    eyeIris: '#D49A2A',
    pawPad: '#2F2421',
    claw: '#F2EBDD',
    mouthInner: '#441C21',
    tongue: '#C65D62',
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

function createCubTwoToneGradientMap(): THREE.DataTexture {
  // Clean 2-tone flat-vector stop keeping cream belly bright & natural (matching adult tiger rig)
  const data = new Uint8Array([226, 226, 226, 255, 255, 255, 255, 255]);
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
  ca.lerp(cb, THREE.MathUtils.clamp(t, 0, 1));
  return `#${ca.getHexString()}`;
}

/** Tapered organic stripe stroke ending cleanly at both tips */
function drawTaperedStripe(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  halfWidth: number,
  curveX = 0,
  curveY = 0
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1e-4, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const mx = (x0 + x1) * 0.5 + curveX;
  const my = (y0 + y1) * 0.5 + curveY;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx + nx * halfWidth, my + ny * halfWidth, x1, y1);
  ctx.quadraticCurveTo(mx - nx * halfWidth, my - ny * halfWidth, x0, y0);
  ctx.closePath();
  ctx.fill();
}

/** Authentic wild juvenile tiger torso texture: continuous dorsal stripes, split forks, flank flecks & directional fur grain */
function createCubTorsoTexture(
  pal: CubPalette,
  isSumatran: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich tawny spine fading smoothly into warm cream belly
  for (let x = 0; x < w; x++) {
    const u = x / w;
    const dBack = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25)) * 2;
    let col = pal.base;
    if (dBack < 0.24) {
      col = mixHex(pal.backShade, pal.base, dBack / 0.24);
    } else if (dBack > 0.62) {
      col = mixHex(pal.base, pal.cream, smoothstep01((dBack - 0.62) / 0.22));
    }
    ctx.fillStyle = col;
    ctx.fillRect(x, 0, 1, h);
  }

  // Broad cream throat & lower chest bib flowing down between forelegs
  const bibGrad = ctx.createRadialGradient(w * 0.75, h * 0.14, 14, w * 0.75, h * 0.20, 185);
  bibGrad.addColorStop(0, pal.cream);
  bibGrad.addColorStop(0.60, pal.cream);
  bibGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bibGrad;
  ctx.fillRect(0, 0, w, h * 0.58);

  // Subtle cream lower belly margin
  const bellyGrad = ctx.createLinearGradient(w * 0.55, 0, w * 0.95, 0);
  bellyGrad.addColorStop(0, 'rgba(255,255,255,0)');
  bellyGrad.addColorStop(0.32, pal.cream);
  bellyGrad.addColorStop(0.68, pal.cream);
  bellyGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bellyGrad;
  ctx.fillRect(w * 0.55, h * 0.08, w * 0.40, h * 0.88);

  // Directional soft flat-vector fur grain strokes
  const fRng = seededRandom(5213);
  ctx.fillStyle = pal.backShade;
  ctx.globalAlpha = 0.20;
  for (let i = 0; i < 150; i++) {
    ctx.fillRect(fRng() * w, fRng() * h, 2.0, 16 + fRng() * 24);
  }
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = pal.cream;
  for (let i = 0; i < 50; i++) {
    ctx.fillRect(w * (0.62 + fRng() * 0.26), fRng() * h, 2.2, 18 + fRng() * 24);
  }
  ctx.globalAlpha = 1;

  // Authentic continuous tiger stripes crossing cleanly across the dorsal spine (zero spine pinch!)
  const rng = seededRandom(isSumatran ? 7307 : 3847);
  const count = isSumatran ? 15 : 12;
  ctx.fillStyle = pal.stripe;
  for (let i = 0; i < count; i++) {
    const cy = h * (0.05 + (i / (count - 1)) * 0.88);
    const hw = (isSumatran ? 10 : 12.5) + rng() * 4.0;
    const reachL = 0.23 + rng() * 0.13;
    const reachR = 0.23 + rng() * 0.13;
    const tilt = (rng() - 0.5) * 16;
    const curve = (rng() - 0.5) * 14;
    const dx = w * 0.25;
    const xStart = dx - w * reachL;
    const xEnd = dx + w * reachR;
    drawTaperedStripe(ctx, xStart, cy + tilt, xEnd, cy + tilt, hw, 0, curve - tilt * 1.4);
    if (xStart < 0) {
      drawTaperedStripe(ctx, xStart + w, cy + tilt, xEnd + w, cy + tilt, hw, 0, curve - tilt * 1.4);
    }
    if (xEnd > w) {
      drawTaperedStripe(ctx, xStart - w, cy + tilt, xEnd - w, cy + tilt, hw, 0, curve - tilt * 1.4);
    }

    // Natural Bengal split flank forks on alternating stripes
    if (i % 2 === 1 && i > 1 && i < count - 1) {
      const subY = cy + (rng() > 0.5 ? 16 : -16);
      const subReach = 0.13 + rng() * 0.05;
      const subHw = hw * 0.54;
      drawTaperedStripe(ctx, w * 0.11, subY, w * 0.11 - w * subReach, subY + 8, subHw, 0, curve * 0.35);
      drawTaperedStripe(ctx, w * 0.39, subY, w * 0.39 + w * subReach, subY + 8, subHw, 0, curve * 0.35);
      if (w * 0.11 - w * subReach < 0) {
        drawTaperedStripe(ctx, w * 1.11, subY, w * 1.11 - w * subReach, subY + 8, subHw, 0, curve * 0.35);
      }
      if (w * 0.39 + w * subReach > w) {
        drawTaperedStripe(ctx, w * -0.61, subY, w * -0.61 + w * subReach, subY + 8, subHw, 0, curve * 0.35);
      }
    }

    // Subtle organic teardrop flecks near lower rib & hip
    if (i > 1 && i < count - 2 && rng() > 0.38) {
      const fy = cy + (rng() - 0.5) * 18;
      ctx.beginPath();
      ctx.ellipse(w * (0.04 + rng() * 0.06), fy, 4.5 + rng() * 2.5, 11 + rng() * 6, 0.2, 0, Math.PI * 2);
      ctx.ellipse(w * (0.46 - rng() * 0.06), fy, 4.5 + rng() * 2.5, 11 + rng() * 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dark spine saddle stripe & continuous shoulder contour arch
  drawTaperedStripe(ctx, w * 0.25, 0, w * 0.25, h * 0.28, 9.5);
  drawTaperedStripe(ctx, w * 0.06, h * 0.22, w * 0.44, h * 0.22, 8.5, 0, -h * 0.11);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** Seamless muscular juvenile leg texture with continuous outer stripes */
function createCubLegTexture(
  pal: CubPalette,
  isSumatran: boolean,
  isLeft: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, pal.base);
  grad.addColorStop(0.56, pal.base);
  grad.addColorStop(0.84, mixHex(pal.base, pal.cream, 0.38));
  grad.addColorStop(0.95, pal.cream);
  grad.addColorStop(1.0, pal.cream);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Cream inner forearm / thigh
  const innerCenter = isLeft ? w * 0.5 : 0;
  const drawInner = (cx: number) => {
    const ig = ctx.createLinearGradient(cx - 64, 0, cx + 64, 0);
    ig.addColorStop(0, 'rgba(255,255,255,0)');
    ig.addColorStop(0.45, pal.cream);
    ig.addColorStop(0.55, pal.cream);
    ig.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = ig;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(0, h * 0.15, w, h * 0.85);
    ctx.globalAlpha = 1;
  };
  drawInner(innerCenter);
  if (!isLeft) drawInner(w);

  // Subtle vertical fur-grain strokes
  const lfRng = seededRandom(isLeft ? 3911 : 6553);
  ctx.fillStyle = pal.backShade;
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 55; i++) {
    ctx.fillRect(lfRng() * w, lfRng() * h * 0.86, 2, 14 + lfRng() * 22);
  }
  ctx.globalAlpha = 1;

  // Continuous seamless outer leg stripes (zero center pinch or seam!)
  ctx.fillStyle = pal.stripe;
  const rows = isSumatran ? 8 : 6;
  const rng = seededRandom(isLeft ? 4817 : 8011);
  const drawSeamlessBand = (cx: number, y: number, span: number, tilt: number, hw: number, curve: number) => {
    drawTaperedStripe(ctx, cx - span, y + tilt, cx + span, y + tilt, hw, 0, curve - tilt * 1.5);
  };
  for (let r = 0; r < rows; r++) {
    const y = h * (0.10 + (r / rows) * 0.64);
    const hw = 9.0 + rng() * 3.8;
    const span = w * (0.27 + rng() * 0.08);
    const tilt = (rng() - 0.5) * 14;
    const curve = (rng() - 0.5) * 8;
    if (isLeft) {
      drawSeamlessBand(0, y, span, tilt, hw, curve);
      drawSeamlessBand(w, y, span, tilt, hw, curve);
      if (r >= rows - 2) {
        ctx.beginPath();
        ctx.ellipse(0, y + 24, 5.5, 3.8, 0, 0, Math.PI * 2);
        ctx.ellipse(w, y + 24, 5.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      drawSeamlessBand(w * 0.5, y, span, tilt, hw, curve);
      if (r >= rows - 2) {
        ctx.beginPath();
        ctx.ellipse(w * 0.5, y + 24, 5.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** Realistic ringed juvenile tiger tail texture (8 graduated bands + dark velvet tip) */
function createCubTailTexture(pal: CubPalette, maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = pal.cream;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(w * 0.65, 0, w * 0.20, h * 0.48);
  ctx.globalAlpha = 1;

  ctx.fillStyle = pal.stripe;
  const rings = 8;
  for (let i = 0; i < rings; i++) {
    const y = h * (0.07 + i * 0.095);
    const bandH = h * (i % 2 === 0 ? 0.042 : 0.032);
    ctx.fillRect(0, y, w, bandH);
  }
  ctx.fillRect(0, h * 0.83, w, h * 0.17);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** Authentic wild tiger cub face texture — crisp Wang forehead, cream brow spots, tear tracks & radiating cheek bars (ZERO blush circles!) */
function createCubHeadTexture(pal: CubPalette, maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, w, h);

  // Natural tawny crown gradient
  const crown = ctx.createRadialGradient(w * 0.5, h * 0.16, 14, w * 0.5, h * 0.28, 200);
  crown.addColorStop(0, pal.backShade);
  crown.addColorStop(0.55, pal.base);
  crown.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crown;
  ctx.fillRect(0, 0, w, h * 0.60);

  // Integrated natural cream cheek/ruff transition
  for (const cx of [w * 0.19, w * 0.81]) {
    const cg = ctx.createRadialGradient(cx, h * 0.68, 12, cx, h * 0.68, 122);
    cg.addColorStop(0, pal.cream);
    cg.addColorStop(0.46, pal.cream);
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, w, h);
  }

  // Natural cream muzzle & chin
  ctx.fillStyle = pal.cream;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.75, 114, 76, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle cream supraorbital brow spots right above inner eye corners (iconic tiger cub marking!)
  ctx.fillStyle = pal.cream;
  ctx.beginPath();
  ctx.ellipse(w * 0.37, h * 0.34, 24, 11, -0.22, 0, Math.PI * 2);
  ctx.ellipse(w * 0.63, h * 0.34, 24, 11, 0.22, 0, Math.PI * 2);
  ctx.fill();

  // Subtle natural philtrum line under nose
  ctx.fillStyle = pal.stripe;
  drawTaperedStripe(ctx, w * 0.5, h * 0.625, w * 0.5, h * 0.715, 3.8);

  // Authentic juvenile tiger "Wang" crown trident & continuous brow bar
  drawTaperedStripe(ctx, w * 0.5, h * 0.05, w * 0.5, h * 0.41, 11.5);
  drawTaperedStripe(ctx, w * 0.31, h * 0.13, w * 0.69, h * 0.13, 9.5);
  drawTaperedStripe(ctx, w * 0.24, h * 0.23, w * 0.76, h * 0.23, 9.5, 0, h * 0.12);

  // Authentic tear-track lines, outer-eye markings & radiating cheek stripes
  for (const s of [-1, 1]) {
    drawTaperedStripe(ctx, w * 0.5 + s * 18, h * 0.39, w * 0.5 + s * 116, h * 0.28, 10.5, 0, 8);
    drawTaperedStripe(ctx, w * 0.5 + s * 134, h * 0.16, w * 0.5 + s * 66, h * 0.31, 8.5);
    // Natural inner-eye tear-track lines down along snout bridge
    drawTaperedStripe(ctx, w * 0.5 + s * 36, h * 0.43, w * 0.5 + s * 52, h * 0.61, 6.2, s * -5, 4);
    // Outer eye corner extension
    drawTaperedStripe(ctx, w * 0.5 + s * 46, h * 0.42, w * 0.5 + s * 138, h * 0.35, 8.0);
    drawTaperedStripe(ctx, w * 0.5 + s * 46, h * 0.46, w * 0.5 + s * 124, h * 0.50, 6.0);
    // Radiating cheek bars
    drawTaperedStripe(ctx, w * 0.5 + s * 242, h * 0.30, w * 0.5 + s * 112, h * 0.40, 9.5);
    drawTaperedStripe(ctx, w * 0.5 + s * 246, h * 0.43, w * 0.5 + s * 102, h * 0.49, 11.5);
    drawTaperedStripe(ctx, w * 0.5 + s * 246, h * 0.55, w * 0.5 + s * 98, h * 0.59, 12.0);
    drawTaperedStripe(ctx, w * 0.5 + s * 234, h * 0.66, w * 0.5 + s * 114, h * 0.68, 10.5);
    drawTaperedStripe(ctx, w * 0.5 + s * 208, h * 0.77, w * 0.5 + s * 126, h * 0.77, 9.0);
  }

  // Subtle dark whisker pore rows
  ctx.globalAlpha = 0.85;
  for (const s of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(w * 0.5 + s * (26 + c * 12), h * (0.655 + r * 0.035), 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Realistic wild juvenile tiger torso (3–5 months old):
 * Lean athletic spine, gentle youthful shoulder depth, natural slightly soft cub belly,
 * sturdy juvenile neck flowing continuously straight into rear of skull.
 * Centered around bodyPivot.y = 0.43m (natural slightly leggy cub stance!).
 */
function createCubTorsoGeo(): THREE.BufferGeometry {
  const rings = 40;
  const radialSegs = 28;
  const stride = radialSegs + 1;
  const zStart = -0.44;
  const totalLen = 0.94; // ends at z = +0.50 directly inside rear skull

  const keys = [0.0, 0.08, 0.18, 0.34, 0.54, 0.72, 0.84, 0.94, 1.0];
  const rxKeys = [0.042, 0.132, 0.162, 0.158, 0.148, 0.168, 0.164, 0.138, 0.114];
  const yTopKeys = [0.055, 0.112, 0.132, 0.128, 0.126, 0.154, 0.162, 0.156, 0.142];
  const yBotKeys = [-0.025, -0.105, -0.150, -0.172, -0.168, -0.162, -0.105, -0.020, 0.032];

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const skinIndices = new Uint16Array((rings + 1) * stride * 4);
  const skinWeights = new Float32Array((rings + 1) * stride * 4);

  const boneStops = [0.22, 0.54, 0.80, 1.0];

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const z = zStart + tc * totalLen;
    const rx = sampleKeyedProfile(keys, rxKeys, tc, 0.014);
    const yTop = sampleKeyedProfile(keys, yTopKeys, tc);
    const yBot = sampleKeyedProfile(keys, yBotKeys, tc);
    const cy = 0.5 * (yTop + yBot);
    const ryHalf = Math.max(0.014, 0.5 * (yTop - yBot));
    const pole = i === 0 || i === rings;

    // Subtle integrated juvenile shoulder & hip fullness (zero separate pasted-on blocks!)
    const isShoulder = smoothstep01((tc - 0.62) / 0.16) * (1 - smoothstep01((tc - 0.86) / 0.12));
    const isHip = smoothstep01((tc - 0.08) / 0.10) * (1 - smoothstep01((tc - 0.30) / 0.12));

    const rawW = [0, 0, 0, 0];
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

      const flankBias = Math.abs(cT) * Math.max(0, 1 - Math.abs(sT - 0.2));
      const musBulge = 1 + 0.055 * isShoulder * flankBias + 0.045 * isHip * flankBias;
      const x = pole ? 0.004 * cT : cT * rx * musBulge;
      const y = pole ? cy + 0.004 * sT : cy + sT * ryHalf;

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

      const wSum = rawW[0] + rawW[1] + rawW[2] + rawW[3];
      skinWeights[idx * 4] = rawW[0] / wSum;
      skinWeights[idx * 4 + 1] = rawW[1] / wSum;
      skinWeights[idx * 4 + 2] = rawW[2] / wSum;
      skinWeights[idx * 4 + 3] = rawW[3] / wSum;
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
 * Authentic wild juvenile tiger leg with slightly large sturdy paws they grow into!
 * Closed dome top curves strictly inward inside the torso envelope.
 */
function createCubLimbWithPawGeo(isFront: boolean, isLeft: boolean): THREE.BufferGeometry {
  const rings = 28;
  const radialSegs = 20;
  const stride = radialSegs + 1;
  const sideSign = isLeft ? 1 : -1;

  // Slightly longer athletic juvenile legs extending down to floor at y = -0.43
  const yKeys = [0.0, 0.04, 0.14, 0.34, 0.56, 0.76, 0.89, 0.96, 1.0];
  const yVals = [0.12, 0.09, 0.03, -0.09, -0.22, -0.34, -0.398, -0.422, -0.430];

  const rxVals = isFront
    ? [0.008, 0.042, 0.060, 0.056, 0.046, 0.042, 0.052, 0.056, 0.018]
    : [0.008, 0.044, 0.066, 0.060, 0.046, 0.040, 0.050, 0.054, 0.018];
  const rzVals = isFront
    ? [0.008, 0.046, 0.068, 0.062, 0.050, 0.046, 0.064, 0.068, 0.022]
    : [0.008, 0.052, 0.082, 0.070, 0.052, 0.046, 0.064, 0.068, 0.022];
  const zShift = isFront
    ? [0.0, 0.0, 0.0, 0.004, 0.008, 0.012, 0.032, 0.040, 0.040]
    : [0.0, -0.006, -0.016, -0.042, -0.048, -0.020, 0.016, 0.030, 0.030];
  const xInward = [
    -0.056 * sideSign,
    -0.040 * sideSign,
    -0.018 * sideSign,
    -0.006 * sideSign,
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

    let b0 = 0;
    let b1 = 1;
    let w1 = 0;
    if (tc < 0.42) {
      b0 = 0;
      b1 = 1;
      w1 = smoothstep01((tc - 0.16) / 0.26);
    } else if (tc < 0.78) {
      b0 = 1;
      b1 = 2;
      w1 = smoothstep01((tc - 0.56) / 0.22);
    } else {
      b0 = 2;
      b1 = 3;
      w1 = smoothstep01((tc - 0.78) / 0.14);
    }
    const w0 = 1 - w1;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const x = cx + Math.cos(theta) * rx;
      const z = cz + Math.sin(theta) * rz;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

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

/** Natural graceful 5-bone wild tiger cub tail */
function createCubTailGeo(): THREE.BufferGeometry {
  const rings = 24;
  const radialSegs = 14;
  const stride = radialSegs + 1;
  const segLen = 0.115;
  const totalLen = segLen * 5;

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const skinIndices = new Uint16Array((rings + 1) * stride * 4);
  const skinWeights = new Float32Array((rings + 1) * stride * 4);

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const z = -tc * totalLen;
    const r =
      tc > 0.92
        ? Math.max(0.004, 0.032 * Math.sqrt(Math.max(0, 1 - Math.pow((tc - 0.92) / 0.08, 2))))
        : tc < 0.10
          ? 0.046 + 0.006 * (1 - tc / 0.10)
          : 0.032 + 0.014 * (1 - tc);

    const fIdx = tc * 4;
    const b0 = Math.min(3, Math.floor(fIdx));
    const b1 = Math.min(4, b0 + 1);
    const w1 = fIdx - b0;
    const w0 = 1 - w1;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const idx = i * stride + j;
      positions[idx * 3] = Math.cos(theta) * r;
      positions[idx * 3 + 1] = Math.sin(theta) * r;
      positions[idx * 3 + 2] = z;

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
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs, new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1));
  return geo;
}

/**
 * Authentic wild juvenile tiger skull:
 * Gently broad rounded cranium transitioning cleanly into a real feline snout bridge
 * (slightly shorter & fuller-cheeked than an adult tiger, NOT a cartoon chibi sphere!).
 */
function createCubHeadGeo(): THREE.BufferGeometry {
  const rings = 32;
  const radialSegs = 28;
  const stride = radialSegs + 1;
  const zStart = -0.140;
  const totalLen = 0.375; // realistic cub snout length reaching z = +0.235

  const keys = [0.0, 0.14, 0.34, 0.50, 0.66, 0.80, 0.92, 1.0];
  const rxKeys = [0.014, 0.130, 0.168, 0.158, 0.106, 0.072, 0.048, 0.012];
  const yTopKeys = [0.02, 0.122, 0.142, 0.124, 0.076, 0.036, 0.004, -0.022];
  const yBotKeys = [-0.01, -0.095, -0.118, -0.108, -0.088, -0.072, -0.056, -0.040];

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

    // Gentle natural feline cheek fullness (no puffy balls!)
    const cheek = smoothstep01((tc - 0.22) / 0.16) * (1 - smoothstep01((tc - 0.54) / 0.16));

    for (let j = 0; j <= radialSegs; j++) {
      const uRad = j / radialSegs;
      const theta = uRad * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      const cheekW = sT < 0.12 ? 1 + 0.07 * cheek * Math.abs(cT) : 1.0;
      const x = pole ? 0.003 * cT : cT * rx * cheekW;
      const y = pole ? cy + 0.003 * sT : cy + sT * ryHalf;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      const u = THREE.MathUtils.clamp(0.5 + x / 0.36, 0.02, 0.98);
      const v = THREE.MathUtils.clamp(0.5 + (y - 0.008) / 0.28, 0.02, 0.98);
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
  stitchCylindricalNormals(geo, rings, radialSegs, new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -0.25, 0.97).normalize());
  return geo;
}

/** Realistic rounded wild feline cub ear (natural cup silhouette, NOT giant teddy-bear circles) */
function createCubEarGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.056, -0.022);
  shape.quadraticCurveTo(-0.072, 0.052, -0.014, 0.098);
  shape.quadraticCurveTo(0.008, 0.110, 0.032, 0.090);
  shape.quadraticCurveTo(0.068, 0.048, 0.054, -0.022);
  shape.quadraticCurveTo(0.0, -0.038, -0.056, -0.022);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.009,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

export function createFlatCastTigerCub(
  initialConfig: TigerCubConfig,
  maxAnisotropy = 4
): TigerCubController {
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
  root.name = 'FlatCastTigerCub';

  const cubRoot = new THREE.Group();
  cubRoot.name = 'TigerCubRig';
  cubRoot.rotation.order = 'YXZ';
  root.add(cubRoot);

  const gradientMap = trackTex(createCubTwoToneGradientMap());
  const outlineMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#1E1714', side: THREE.BackSide })
  );

  const initPal = CUB_PALETTES[initialConfig.fur];
  const makePair = (color: string, rough = 0.88) => ({
    toon: trackMat(new THREE.MeshToonMaterial({ color, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 })),
  });

  const torsoTexCache = new Map<TigerFurId, THREE.CanvasTexture>();
  const legLTexCache = new Map<TigerFurId, THREE.CanvasTexture>();
  const legRTexCache = new Map<TigerFurId, THREE.CanvasTexture>();
  const tailTexCache = new Map<TigerFurId, THREE.CanvasTexture>();
  const headTexCache = new Map<TigerFurId, THREE.CanvasTexture>();

  const getTextures = (fur: TigerFurId) => {
    if (!torsoTexCache.has(fur)) {
      const p = CUB_PALETTES[fur];
      const isSum = fur === 'sumatran';
      torsoTexCache.set(fur, trackTex(createCubTorsoTexture(p, isSum, maxAnisotropy)));
      legLTexCache.set(fur, trackTex(createCubLegTexture(p, isSum, true, maxAnisotropy)));
      legRTexCache.set(fur, trackTex(createCubLegTexture(p, isSum, false, maxAnisotropy)));
      tailTexCache.set(fur, trackTex(createCubTailTexture(p, maxAnisotropy)));
      headTexCache.set(fur, trackTex(createCubHeadTexture(p, maxAnisotropy)));
    }
    return {
      torsoTex: torsoTexCache.get(fur)!,
      legLTex: legLTexCache.get(fur)!,
      legRTex: legRTexCache.get(fur)!,
      tailTex: tailTexCache.get(fur)!,
      headTex: headTexCache.get(fur)!,
    };
  };

  const initTex = getTextures(initialConfig.fur);
  const torsoMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.torsoTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.torsoTex, roughness: 0.90, metalness: 0 })),
  };
  const legLMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.legLTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.legLTex, roughness: 0.90, metalness: 0 })),
  };
  const legRMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.legRTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.legRTex, roughness: 0.90, metalness: 0 })),
  };
  const tailMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.tailTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.tailTex, roughness: 0.90, metalness: 0 })),
  };
  const headMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.headTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.headTex, roughness: 0.90, metalness: 0 })),
  };
  const creamMats = makePair(initPal.cream, 0.90);
  const baseMats = makePair(initPal.base, 0.90);
  const earBackMats = makePair(initPal.stripe, 0.90);
  const earInnerMats = makePair(initPal.earInner, 0.90);
  const noseMats = makePair(initPal.nose, 0.62);
  const irisMats = makePair(initPal.eyeIris, 0.50);
  const padMats = makePair(initPal.pawPad, 0.92);
  const clawMats = makePair(initPal.claw, 0.60);
  const tongueMat = trackMat(new THREE.MeshToonMaterial({ color: initPal.tongue, gradientMap }));
  const mouthInnerMat = trackMat(new THREE.MeshBasicMaterial({ color: initPal.mouthInner }));
  const darkMat = trackMat(new THREE.MeshBasicMaterial({ color: '#181311' }));
  const catchMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FBF7F0' }));
  const whiskerMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F8F2E7' }));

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
    thickness = 1.04
  ) => {
    let shell: THREE.Mesh | THREE.SkinnedMesh;
    if ((src as THREE.SkinnedMesh).isSkinnedMesh) {
      const sk = src as THREE.SkinnedMesh;
      shell = new THREE.SkinnedMesh(sk.geometry, outlineMat);
      shell.scale.copy(sk.scale).multiplyScalar(thickness);
      shell.position.copy(sk.position);
      shell.rotation.copy(sk.rotation);
      parent.add(shell);
      cubRoot.updateMatrixWorld(true);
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

  // --- BODY PIVOT & SPINE SKELETON ---
  const BASE_BODY_Y = 0.43;
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, BASE_BODY_Y, 0);
  bodyPivot.rotation.order = 'YXZ';
  cubRoot.add(bodyPivot);

  const hipsBone = new THREE.Bone();
  hipsBone.position.set(0, 0.0, -0.28);
  bodyPivot.add(hipsBone);

  const midSpineBone = new THREE.Bone();
  midSpineBone.position.set(0, 0.0, 0.26);
  hipsBone.add(midSpineBone);

  const chestBone = new THREE.Bone();
  chestBone.position.set(0, 0.0, 0.26);
  midSpineBone.add(chestBone);

  const neckBone = new THREE.Bone();
  neckBone.position.set(0, 0.032, 0.18);
  chestBone.add(neckBone);

  const spineSkel = new THREE.Skeleton([hipsBone, midSpineBone, chestBone, neckBone]);
  const torsoGeo = trackGeo(createCubTorsoGeo());
  const torsoMesh = new THREE.SkinnedMesh(torsoGeo, torsoMats.toon);
  torsoMesh.name = 'CubTorso';
  bindMesh(torsoMesh, torsoMats);
  bodyPivot.add(torsoMesh);
  cubRoot.updateMatrixWorld(true);
  torsoMesh.bind(spineSkel);
  addOutlineShell(bodyPivot, torsoMesh, 1.032);

  // --- NATURAL WILD JUVENILE TIGER HEAD ---
  const HEAD_BASE_Y = 0.105;
  const HEAD_BASE_Z = 0.12;
  const headPivot = new THREE.Group();
  headPivot.name = 'CubHeadPivot';
  headPivot.position.set(0, HEAD_BASE_Y, HEAD_BASE_Z);
  headPivot.rotation.order = 'YXZ';
  neckBone.add(headPivot);

  const headGeo = trackGeo(createCubHeadGeo());
  const headMesh = new THREE.Mesh(headGeo, headMats.toon);
  headMesh.name = 'CubHead';
  bindMesh(headMesh, headMats);
  headPivot.add(headMesh);
  addOutlineShell(headPivot, headMesh, 1.032);

  // Natural rounded wild feline ears with crisp white ocelli spots & tawny inner tufts
  const earGeo = trackGeo(createCubEarGeo());
  const earInnerGeo = trackGeo(createCubEarGeo());
  const earSpotGeo = trackGeo(new THREE.SphereGeometry(0.022, 12, 10));
  const earTuftGeo = trackGeo(new THREE.ConeGeometry(0.015, 0.042, 7));
  const earPivots: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const eGrp = new THREE.Group();
    eGrp.position.set(s * 0.104, 0.130, -0.028);
    eGrp.rotation.set(-0.08, s * 0.24, -s * 0.34);
    headPivot.add(eGrp);
    earPivots.push(eGrp);

    const earBack = new THREE.Mesh(earGeo, earBackMats.toon);
    bindMesh(earBack, earBackMats);
    eGrp.add(earBack);
    addOutlineShell(eGrp, earBack, 1.05);

    const earInner = new THREE.Mesh(earInnerGeo, earInnerMats.toon);
    earInner.scale.set(0.68, 0.68, 0.62);
    earInner.position.set(0, -0.004, 0.013);
    bindMesh(earInner, earInnerMats);
    eGrp.add(earInner);

    // Real tiger rear white ocellus spot
    const spot = new THREE.Mesh(earSpotGeo, creamMats.toon);
    spot.scale.set(1.05, 0.90, 0.32);
    spot.position.set(0, 0.010, -0.021);
    bindMesh(spot, creamMats);
    eGrp.add(spot);

    // Subtle inner ear tuft
    const tuft = new THREE.Mesh(earTuftGeo, creamMats.toon);
    tuft.position.set(-s * 0.010, -0.014, 0.021);
    tuft.rotation.set(0.24, 0, s * 0.66);
    bindMesh(tuft, creamMats);
    eGrp.add(tuft);
  }

  // Authentic wild feline almond-oval eyes (realistic size, subtle natural vertical pupil, single crisp catchlight!)
  const eyeSocketGeo = trackGeo(new THREE.SphereGeometry(0.032, 16, 14));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.026, 16, 14));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.016, 14, 12));
  const catchGeo = trackGeo(new THREE.SphereGeometry(0.0055, 10, 8));
  const lidGeo = trackGeo(new THREE.SphereGeometry(0.034, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const eyelidGroups: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const eGrp = new THREE.Group();
    // Seated cleanly along the real angled feline orbital plane (inner corner flush, outer corner swept naturally)
    eGrp.position.set(s * 0.068, 0.028, 0.148);
    eGrp.rotation.set(-0.06, s * 0.52, s * 0.06);
    headPivot.add(eGrp);

    // Natural dark lash rim eyeliner
    const rim = new THREE.Mesh(eyeSocketGeo, darkMat);
    rim.scale.set(1.16, 0.88, 0.56);
    eGrp.add(rim);

    // Natural golden-amber iris
    const iris = new THREE.Mesh(irisGeo, irisMats.toon);
    iris.scale.set(1.06, 0.84, 0.58);
    iris.position.set(0, 0.0, 0.005);
    bindMesh(iris, irisMats);
    eGrp.add(iris);

    // Realistic feline slightly elliptical pupil
    const pupil = new THREE.Mesh(pupilGeo, darkMat);
    pupil.scale.set(0.72, 1.02, 0.50);
    pupil.position.set(0, 0.0, 0.014);
    eGrp.add(pupil);

    // Single subtle natural light reflection
    const c1 = new THREE.Mesh(catchGeo, catchMat);
    c1.position.set(-0.006, 0.008, 0.021);
    eGrp.add(c1);

    // Blinking natural eyelid hood (deep enough to cover iris & catchlight when closed)
    const lid = new THREE.Group();
    lid.position.set(0, 0.002, 0.002);
    lid.rotation.x = -1.06;
    const lidMesh = new THREE.Mesh(lidGeo, baseMats.toon);
    lidMesh.scale.set(1.16, 0.92, 0.80);
    bindMesh(lidMesh, baseMats);
    lid.add(lidMesh);
    eGrp.add(lid);
    eyelidGroups.push(lid);
  }

  // Authentic muted terracotta tiger nose pad + sculpted dark nostrils
  const noseGeo = trackGeo(new THREE.SphereGeometry(0.028, 16, 12));
  const nose = new THREE.Mesh(noseGeo, noseMats.toon);
  nose.scale.set(1.14, 0.72, 0.72);
  nose.position.set(0, -0.026, 0.228);
  bindMesh(nose, noseMats);
  headPivot.add(nose);

  const nostrilGeo = trackGeo(new THREE.SphereGeometry(0.008, 10, 8));
  for (const s of [-1, 1]) {
    const n = new THREE.Mesh(nostrilGeo, darkMat);
    n.scale.set(1.0, 0.72, 0.6);
    n.position.set(s * 0.014, -0.030, 0.244);
    headPivot.add(n);
  }

  // Smooth natural feline whisker pads (tucked sleekly along upper snout)
  const padGeo = trackGeo(new THREE.SphereGeometry(0.034, 14, 12));
  for (const s of [-1, 1]) {
    const mp = new THREE.Mesh(padGeo, creamMats.toon);
    mp.scale.set(0.95, 0.68, 1.05);
    mp.position.set(s * 0.024, -0.050, 0.196);
    bindMesh(mp, creamMats);
    headPivot.add(mp);
  }

  // Subtle dark feline upper-lip seam
  const lipGeo = trackGeo(new THREE.TorusGeometry(0.038, 0.0038, 6, 16, Math.PI * 0.72));
  const lip = new THREE.Mesh(lipGeo, darkMat);
  lip.rotation.set(Math.PI * 0.56, 0, Math.PI * 1.14);
  lip.position.set(0, -0.062, 0.196);
  headPivot.add(lip);

  // Realistic articulated lower jaw + natural dark mouth interior + subtle tongue & tiny milk teeth
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.062, 0.118);
  headPivot.add(jawPivot);

  const chinGeo = trackGeo(new THREE.SphereGeometry(0.038, 14, 12));
  const chin = new THREE.Mesh(chinGeo, creamMats.toon);
  chin.scale.set(1.05, 0.55, 1.38);
  chin.position.set(0, -0.012, 0.062);
  bindMesh(chin, creamMats);
  jawPivot.add(chin);

  const mouthGeo = trackGeo(new THREE.SphereGeometry(0.030, 12, 10));
  const mouthIn = new THREE.Mesh(mouthGeo, mouthInnerMat);
  mouthIn.scale.set(0.95, 0.36, 1.05);
  mouthIn.position.set(0, 0.002, 0.066);
  jawPivot.add(mouthIn);

  const tongueGeo = trackGeo(new THREE.SphereGeometry(0.018, 12, 10));
  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.scale.set(0.88, 0.32, 1.65);
  tongue.position.set(0, 0.005, 0.074);
  jawPivot.add(tongue);

  // Small natural cub canine teeth (subtle, authentic juvenile tiger!)
  const toothGeo = trackGeo(new THREE.ConeGeometry(0.005, 0.018, 6));
  for (const s of [-1, 1]) {
    const upT = new THREE.Mesh(toothGeo, clawMats.toon);
    upT.position.set(s * 0.022, -0.066, 0.205);
    upT.rotation.x = Math.PI;
    headPivot.add(upT);

    const lowT = new THREE.Mesh(toothGeo, clawMats.toon);
    lowT.scale.set(0.85, 0.85, 0.85);
    lowT.position.set(s * 0.018, 0.004, 0.086);
    jawPivot.add(lowT);
  }

  // Fine natural whiskers (4 muzzle + 2 brow per side)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const yOff = -0.042 - i * 0.009;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(s * 0.044, yOff, 0.194),
        new THREE.Vector3(s * 0.120, yOff - 0.006, 0.184),
        new THREE.Vector3(s * 0.188, yOff - 0.022 - i * 0.008, 0.156)
      );
      headPivot.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 8, 0.0018, 5, false)), whiskerMat));
    }
    for (let i = 0; i < 2; i++) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(s * (0.048 + i * 0.016), 0.066, 0.140),
        new THREE.Vector3(s * (0.084 + i * 0.016), 0.082, 0.148),
        new THREE.Vector3(s * (0.118 + i * 0.016), 0.072, 0.132)
      );
      headPivot.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 6, 0.0015, 4, false)), whiskerMat));
    }
  }

  // --- 4 STURDY CLOSED-TOP SEAMLESS SKINNED LEGS WITH REALISTIC BIG CUB PAWS ---
  interface CubLegRig {
    hip: THREE.Bone;
    knee: THREE.Bone;
    ankle: THREE.Bone;
    paw: THREE.Bone;
  }

  const buildCubLeg = (
    name: string,
    isFront: boolean,
    isLeft: boolean,
    mountParent: THREE.Object3D,
    mountPos: [number, number, number]
  ): CubLegRig => {
    const legGroup = new THREE.Group();
    legGroup.name = name;
    legGroup.position.set(...mountPos);
    mountParent.add(legGroup);

    const hip = new THREE.Bone();
    hip.position.set(0, 0, 0);
    legGroup.add(hip);

    const knee = new THREE.Bone();
    knee.position.set(0, -0.18, 0);
    hip.add(knee);

    const ankle = new THREE.Bone();
    ankle.position.set(0, -0.16, 0.008);
    knee.add(ankle);

    const paw = new THREE.Bone();
    paw.position.set(0, -0.06, 0.026);
    ankle.add(paw);

    const legSkel = new THREE.Skeleton([hip, knee, ankle, paw]);
    const legGeo = trackGeo(createCubLimbWithPawGeo(isFront, isLeft));
    const pair = isLeft ? legLMats : legRMats;
    const legMesh = new THREE.SkinnedMesh(legGeo, pair.toon);
    legMesh.name = `${name}Mesh`;
    bindMesh(legMesh, pair);
    legGroup.add(legMesh);
    cubRoot.updateMatrixWorld(true);
    legMesh.bind(legSkel);
    addOutlineShell(legGroup, legMesh, 1.04);

    // Sculpted feline toes + dark charcoal digital pads + neat small ivory claws
    const toeGeo = trackGeo(new THREE.SphereGeometry(0.019, 12, 10));
    const padGeo = trackGeo(new THREE.SphereGeometry(0.011, 10, 8));
    const heelGeo = trackGeo(new THREE.SphereGeometry(0.022, 12, 10));
    const clawGeo = trackGeo(new THREE.ConeGeometry(0.005, 0.018, 6));

    const toeOffsets = [-0.033, -0.011, 0.011, 0.033];
    for (let t = 0; t < 4; t++) {
      const forward = t === 1 || t === 2 ? 0.044 : 0.032;
      const toe = new THREE.Mesh(toeGeo, creamMats.toon);
      toe.scale.set(0.92, 0.80, 1.28);
      toe.position.set(toeOffsets[t], -0.012, forward);
      bindMesh(toe, creamMats);
      paw.add(toe);

      const dPad = new THREE.Mesh(padGeo, padMats.toon);
      dPad.scale.set(0.95, 0.42, 1.15);
      dPad.position.set(toeOffsets[t], -0.026, forward + 0.002);
      bindMesh(dPad, padMats);
      paw.add(dPad);

      const claw = new THREE.Mesh(clawGeo, clawMats.toon);
      claw.rotation.x = Math.PI * 0.56;
      claw.position.set(toeOffsets[t], -0.016, forward + 0.022);
      bindMesh(claw, clawMats);
      paw.add(claw);
    }
    const heel = new THREE.Mesh(heelGeo, padMats.toon);
    heel.scale.set(1.36, 0.36, 1.05);
    heel.position.set(0, -0.026, 0.004);
    bindMesh(heel, padMats);
    paw.add(heel);

    return { hip, knee, ankle, paw };
  };

  // Mounted tucked strictly inside the continuous torso envelope
  const frontL = buildCubLeg('CubFrontLeft', true, true, chestBone, [0.095, 0.0, 0.04]);
  const frontR = buildCubLeg('CubFrontRight', true, false, chestBone, [-0.095, 0.0, 0.04]);
  const backL = buildCubLeg('CubBackLeft', false, true, hipsBone, [0.092, 0.0, 0.03]);
  const backR = buildCubLeg('CubBackRight', false, false, hipsBone, [-0.092, 0.0, 0.03]);

  // --- GRACEFUL 5-BONE RINGED WILD TIGER CUB TAIL ---
  const tailMount = new THREE.Group();
  tailMount.position.set(0, 0.056, -0.14);
  hipsBone.add(tailMount);

  const tailBones: THREE.Bone[] = [];
  let prevB: THREE.Object3D = tailMount;
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Bone();
    b.position.set(0, 0, i === 0 ? 0 : -0.115);
    prevB.add(b);
    tailBones.push(b);
    prevB = b;
  }
  const tailSkel = new THREE.Skeleton(tailBones);
  const tailGeo = trackGeo(createCubTailGeo());
  const tailMesh = new THREE.SkinnedMesh(tailGeo, tailMats.toon);
  tailMesh.name = 'CubTail';
  bindMesh(tailMesh, tailMats);
  tailMount.add(tailMesh);
  cubRoot.updateMatrixWorld(true);
  tailMesh.bind(tailSkel);
  addOutlineShell(tailMount, tailMesh, 1.05);

  // --- NATURALISTIC JUNGLE CLEARING (NO CANDY FLOWERS, NO TOY BALL, NO NEON BUTTERFLY) ---
  const meadowGroup = new THREE.Group();
  meadowGroup.name = 'CubJungleClearing';
  meadowGroup.visible = initialConfig.showMeadow;
  root.add(meadowGroup);

  const mossOuterMat = trackMat(new THREE.MeshToonMaterial({ color: '#6E9358', gradientMap }));
  const mossInnerMat = trackMat(new THREE.MeshToonMaterial({ color: '#83A766', gradientMap }));
  const dirtMat = trackMat(new THREE.MeshToonMaterial({ color: '#C5AC84', gradientMap }));
  const rockMat = trackMat(new THREE.MeshToonMaterial({ color: '#9C9488', gradientMap }));
  const rockTopMat = trackMat(new THREE.MeshToonMaterial({ color: '#B3AA9D', gradientMap }));
  const bambooMat = trackMat(new THREE.MeshToonMaterial({ color: '#587F49', gradientMap }));
  const fernMat = trackMat(new THREE.MeshToonMaterial({ color: '#4E763F', gradientMap }));
  const dryLeafMat = trackMat(new THREE.MeshToonMaterial({ color: '#B2844E', gradientMap }));

  const islandOuter = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.45, 2.6, 0.14, 36)), mossOuterMat);
  islandOuter.position.y = -0.07;
  islandOuter.receiveShadow = true;
  meadowGroup.add(islandOuter);

  const islandInner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.80, 1.92, 0.025, 32)), mossInnerMat);
  islandInner.position.y = 0.008;
  islandInner.receiveShadow = true;
  meadowGroup.add(islandInner);

  const earthPatch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.12, 1.18, 0.012, 28)), dirtMat);
  earthPatch.position.set(0.02, 0.016, 0.08);
  earthPatch.receiveShadow = true;
  meadowGroup.add(earthPatch);

  // Weathered sandstone basking rocks & moss cap
  const mRng = seededRandom(7127);
  const rock1 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.42, 0)), rockMat);
  rock1.scale.set(1.45, 0.52, 1.05);
  rock1.position.set(-1.15, 0.16, -0.78);
  rock1.rotation.set(0.12, 0.45, -0.06);
  rock1.castShadow = true;
  rock1.receiveShadow = true;
  meadowGroup.add(rock1);

  const rock1Moss = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 0.04, 10)), mossOuterMat);
  rock1Moss.position.set(-1.12, 0.34, -0.76);
  rock1Moss.rotation.z = -0.08;
  meadowGroup.add(rock1Moss);

  const rock2 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.24, 0)), rockTopMat);
  rock2.scale.set(1.25, 0.55, 0.95);
  rock2.position.set(1.18, 0.09, -0.68);
  rock2.rotation.y = -0.6;
  rock2.castShadow = true;
  meadowGroup.add(rock2);

  // Smooth river pebbles
  const pebGeo = trackGeo(new THREE.SphereGeometry(0.075, 10, 8));
  for (let i = 0; i < 10; i++) {
    const ang = mRng() * Math.PI * 2;
    const dist = 1.05 + mRng() * 1.05;
    const p = new THREE.Mesh(pebGeo, i % 2 === 0 ? rockMat : rockTopMat);
    p.scale.set(0.8 + mRng() * 0.7, 0.34 + mRng() * 0.22, 0.7 + mRng() * 0.5);
    p.position.set(Math.cos(ang) * dist, 0.022, Math.sin(ang) * dist);
    meadowGroup.add(p);
  }

  // Natural bamboo stalks in back corner
  const stalkGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.042, 1.35, 8));
  const nodeGeo = trackGeo(new THREE.TorusGeometry(0.043, 0.006, 5, 12));
  const bambooCoords: Array<[number, number, number]> = [
    [-1.48, -0.95, 1.15],
    [-1.32, -1.16, 0.95],
    [1.42, -1.04, 1.05],
    [1.56, -0.82, 0.85],
  ];
  for (const [bx, bz, bh] of bambooCoords) {
    const grp = new THREE.Group();
    grp.position.set(bx, 0, bz);
    grp.rotation.z = (mRng() - 0.5) * 0.12;
    const stalk = new THREE.Mesh(stalkGeo, bambooMat);
    stalk.scale.y = bh;
    stalk.position.y = 0.675 * bh;
    stalk.castShadow = true;
    grp.add(stalk);
    for (let k = 0; k < 3; k++) {
      const nd = new THREE.Mesh(nodeGeo, mossOuterMat);
      nd.rotation.x = Math.PI / 2;
      nd.position.y = (0.32 + k * 0.38) * bh;
      grp.add(nd);
    }
    meadowGroup.add(grp);
  }

  // Natural fern fronds & dry jungle leaves
  const bladeGeo = trackGeo(new THREE.ConeGeometry(0.034, 0.28, 5));
  for (let i = 0; i < 32; i++) {
    const ang = (i / 32) * Math.PI * 2 + mRng() * 0.2;
    const dist = 1.28 + mRng() * 0.95;
    const b = new THREE.Mesh(bladeGeo, i % 3 === 0 ? fernMat : mossOuterMat);
    b.position.set(Math.cos(ang) * dist, 0.13, Math.sin(ang) * dist);
    b.rotation.set((mRng() - 0.5) * 0.30, mRng() * Math.PI, (mRng() - 0.5) * 0.42);
    b.scale.setScalar(0.75 + mRng() * 0.55);
    meadowGroup.add(b);
  }

  const leafGeo = trackGeo(new THREE.CircleGeometry(0.055, 6));
  leafGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const ang = mRng() * Math.PI * 2;
    const dist = 0.72 + mRng() * 1.15;
    const lf = new THREE.Mesh(leafGeo, dryLeafMat);
    lf.scale.set(1.3, 1, 0.7);
    lf.position.set(Math.cos(ang) * dist, 0.023, Math.sin(ang) * dist);
    lf.rotation.y = mRng() * Math.PI;
    meadowGroup.add(lf);
  }

  // Ground contact shadow disc
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.56, 28));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowDisc = new THREE.Mesh(
    shadowGeo,
    trackMat(new THREE.MeshBasicMaterial({ color: '#1F2937', transparent: true, opacity: 0.18, depthWrite: false }))
  );
  shadowDisc.scale.set(0.76, 1, 1.48);
  shadowDisc.position.y = initialConfig.showMeadow ? 0.024 : 0.004;
  root.add(shadowDisc);

  let currentConfig: TigerCubConfig = { ...initialConfig };
  let exportPBR = false;

  const syncMaterials = () => {
    const usePBR = exportPBR || currentConfig.shadingMode === 'clay';
    for (const b of matBindings) {
      b.mesh.material = usePBR ? b.pbr : b.toon;
    }
    const showOut = !exportPBR && currentConfig.showOutline;
    for (const om of outlineMeshes) om.visible = showOut;
  };

  const applyConfig = (config: TigerCubConfig) => {
    const furChanged = config.fur !== currentConfig.fur;
    currentConfig = { ...config };

    if (furChanged) {
      const p = CUB_PALETTES[config.fur];
      const tex = getTextures(config.fur);
      torsoMats.toon.map = tex.torsoTex;
      torsoMats.pbr.map = tex.torsoTex;
      legLMats.toon.map = tex.legLTex;
      legLMats.pbr.map = tex.legLTex;
      legRMats.toon.map = tex.legRTex;
      legRMats.pbr.map = tex.legRTex;
      tailMats.toon.map = tex.tailTex;
      tailMats.pbr.map = tex.tailTex;
      headMats.toon.map = tex.headTex;
      headMats.pbr.map = tex.headTex;
      torsoMats.toon.needsUpdate = torsoMats.pbr.needsUpdate = true;
      legLMats.toon.needsUpdate = legLMats.pbr.needsUpdate = true;
      legRMats.toon.needsUpdate = legRMats.pbr.needsUpdate = true;
      tailMats.toon.needsUpdate = tailMats.pbr.needsUpdate = true;
      headMats.toon.needsUpdate = headMats.pbr.needsUpdate = true;

      creamMats.toon.color.set(p.cream);
      creamMats.pbr.color.set(p.cream);
      baseMats.toon.color.set(p.base);
      baseMats.pbr.color.set(p.base);
      earBackMats.toon.color.set(p.stripe);
      earBackMats.pbr.color.set(p.stripe);
      earInnerMats.toon.color.set(p.earInner);
      earInnerMats.pbr.color.set(p.earInner);
      noseMats.toon.color.set(p.nose);
      noseMats.pbr.color.set(p.nose);
      irisMats.toon.color.set(p.eyeIris);
      irisMats.pbr.color.set(p.eyeIris);
      padMats.toon.color.set(p.pawPad);
      padMats.pbr.color.set(p.pawPad);
      clawMats.toon.color.set(p.claw);
      clawMats.pbr.color.set(p.claw);
      tongueMat.color.set(p.tongue);
      mouthInnerMat.color.set(p.mouthInner);
    }

    meadowGroup.visible = config.showMeadow;
    shadowDisc.position.y = config.showMeadow ? 0.024 : 0.004;
    syncMaterials();
  };

  const resetPose = () => {
    cubRoot.position.set(0, currentConfig.showMeadow ? 0.022 : 0, 0);
    cubRoot.rotation.set(0, 0, 0);
    bodyPivot.position.set(0, BASE_BODY_Y, 0);
    bodyPivot.rotation.set(0, 0, 0);
    hipsBone.rotation.set(0, 0, 0);
    midSpineBone.rotation.set(0, 0, 0);
    chestBone.rotation.set(0, 0, 0);
    neckBone.rotation.set(0, 0, 0);
    headPivot.position.set(0, HEAD_BASE_Y, HEAD_BASE_Z);
    headPivot.rotation.set(0, 0, 0);
    jawPivot.rotation.set(0, 0, 0);
    for (const leg of [frontL, frontR, backL, backR]) {
      leg.hip.rotation.set(0, 0, 0);
      leg.knee.rotation.set(0, 0, 0);
      leg.ankle.rotation.set(0, 0, 0);
      leg.paw.rotation.set(0, 0, 0);
    }
    tailBones.forEach((b) => b.rotation.set(0, 0, 0));
    earPivots.forEach((e, i) => e.rotation.set(-0.08, (i === 0 ? -1 : 1) * 0.24, (i === 0 ? 1 : -1) * 0.34));
  };

  const update = (elapsedSec: number, _dt: number) => {
    const t = elapsedSec * (currentConfig.speed || 1);
    const anim: TigerCubAnimationId = currentConfig.animation;
    resetPose();

    // Natural feline blinking (eyes closed softly when resting)
    let blinkAmt = 0;
    if (anim === 'nap') {
      blinkAmt = 1;
    } else {
      const bPhase = (t + 1.4) % 4.1;
      if (bPhase < 0.14) blinkAmt = Math.sin((bPhase / 0.14) * Math.PI);
    }
    const lidRotX = THREE.MathUtils.lerp(-1.06, 0.26, blinkAmt);
    eyelidGroups.forEach((l) => { l.rotation.x = lidRotX; });

    // Natural graceful downward-swept tiger cub tail J-curve
    const baseTailPitch = [-0.26, -0.18, 0.12, 0.28, 0.24];
    tailBones.forEach((b, i) => { b.rotation.x = baseTailPitch[i]; });

    if (anim === 'idle') {
      const br = Math.sin(t * 2.0);
      bodyPivot.position.y = BASE_BODY_Y + br * 0.007;
      headPivot.rotation.set(0.02 + Math.sin(t * 1.1) * 0.03, Math.sin(t * 0.65) * 0.12, Math.sin(t * 0.8) * 0.04);
      jawPivot.rotation.x = 0.02 + Math.max(0, br) * 0.02;
      const twitch = Math.pow(Math.max(0, Math.sin(t * 0.82)), 20) * 0.18;
      earPivots[0].rotation.z += twitch;
      tailBones.forEach((b, i) => {
        b.rotation.y = Math.sin(t * 1.9 - i * 0.52) * (0.06 + i * 0.04);
      });
    } else if (anim === 'waddle') {
      const ph = t * Math.PI * 2 * 0.85;
      bodyPivot.position.y = BASE_BODY_Y + Math.abs(Math.sin(ph)) * 0.018;
      bodyPivot.rotation.z = Math.sin(ph) * 0.032;
      headPivot.rotation.set(0.04 + Math.abs(Math.sin(ph)) * 0.03, Math.sin(ph) * 0.05, 0);
      const stride = 0.36;
      frontL.hip.rotation.x = Math.sin(ph) * stride;
      frontR.hip.rotation.x = Math.sin(ph + Math.PI) * stride;
      backL.hip.rotation.x = Math.sin(ph + Math.PI * 0.85) * stride;
      backR.hip.rotation.x = Math.sin(ph + Math.PI * 1.85) * stride;
      frontL.knee.rotation.x = Math.max(0, -Math.sin(ph + 0.5)) * 0.32;
      frontR.knee.rotation.x = Math.max(0, -Math.sin(ph + Math.PI + 0.5)) * 0.32;
      backL.knee.rotation.x = Math.max(0, Math.sin(ph + Math.PI * 0.85)) * 0.28;
      backR.knee.rotation.x = Math.max(0, Math.sin(ph + Math.PI * 1.85)) * 0.28;
      tailBones.forEach((b, i) => {
        b.rotation.y = Math.sin(ph - i * 0.45) * 0.14;
      });
    } else if (anim === 'bound') {
      const ph = t * Math.PI * 2 * 1.25;
      const stride = Math.max(0, Math.sin(ph));
      bodyPivot.position.y = BASE_BODY_Y + 0.058 * Math.abs(Math.cos(ph)) + stride * 0.11;
      bodyPivot.rotation.x = Math.cos(ph) * 0.16;
      headPivot.rotation.x = -Math.cos(ph) * 0.10 - 0.04;
      jawPivot.rotation.x = 0.08;
      const fSwing = Math.sin(ph - 0.3) * 0.48;
      const bSwing = -Math.sin(ph - 0.3) * 0.50;
      frontL.hip.rotation.x = fSwing;
      frontR.hip.rotation.x = fSwing + 0.05;
      backL.hip.rotation.x = bSwing;
      backR.hip.rotation.x = bSwing - 0.05;
      frontL.knee.rotation.x = Math.max(0, -fSwing) * 0.55;
      frontR.knee.rotation.x = Math.max(0, -(fSwing + 0.05)) * 0.55;
      backL.knee.rotation.x = Math.max(0, -bSwing) * 0.45;
      backR.knee.rotation.x = Math.max(0, -(bSwing - 0.05)) * 0.45;
      tailBones.forEach((b, i) => {
        b.rotation.x = -0.06 + Math.sin(ph - i * 0.4) * 0.12;
      });
    } else if (anim === 'play-pounce') {
      const cyc = (t % 2.8) / 2.8;
      if (cyc < 0.46) {
        // Real stalking tiger crouch with folded legs & subtle haunch wiggle
        const c = smoothstep01(cyc / 0.32);
        bodyPivot.position.y = THREE.MathUtils.lerp(BASE_BODY_Y, 0.38, c);
        bodyPivot.rotation.x = THREE.MathUtils.lerp(0, 0.08, c);
        bodyPivot.rotation.z = Math.sin(cyc * 36) * 0.035 * c;
        frontL.hip.rotation.x = -0.82 * c;
        frontR.hip.rotation.x = -0.82 * c;
        frontL.knee.rotation.x = 1.38 * c;
        frontR.knee.rotation.x = 1.38 * c;
        frontL.ankle.rotation.x = -0.58 * c;
        frontR.ankle.rotation.x = -0.58 * c;
        backL.hip.rotation.x = -0.78 * c;
        backR.hip.rotation.x = -0.78 * c;
        backL.knee.rotation.x = 1.36 * c;
        backR.knee.rotation.x = 1.36 * c;
        backL.ankle.rotation.x = -0.56 * c;
        backR.ankle.rotation.x = -0.56 * c;
        headPivot.rotation.x = -0.14 * c;
        tailBones.forEach((b, i) => {
          b.rotation.x = 0.04;
          b.rotation.y = Math.sin(cyc * 32 - i * 0.55) * 0.18 * c;
        });
      } else if (cyc < 0.72) {
        const p = (cyc - 0.46) / 0.26;
        const arc = Math.sin(p * Math.PI);
        bodyPivot.position.y = 0.47 + arc * 0.20;
        bodyPivot.position.z = Math.sin(p * Math.PI) * 0.16;
        bodyPivot.rotation.x = (0.45 - p) * 0.34;
        frontL.hip.rotation.x = -0.66 * arc;
        frontR.hip.rotation.x = -0.62 * arc;
        backL.hip.rotation.x = 0.58 * arc;
        backR.hip.rotation.x = 0.60 * arc;
        jawPivot.rotation.x = 0.18;
      } else {
        const p = (cyc - 0.72) / 0.28;
        bodyPivot.position.y = BASE_BODY_Y - Math.sin(p * Math.PI) * 0.015;
        tailBones.forEach((b, i) => {
          b.rotation.y = Math.sin(p * Math.PI * 4 - i * 0.45) * 0.14;
        });
      }
    } else if (anim === 'sit') {
      bodyPivot.position.y = 0.38;
      bodyPivot.rotation.x = -0.34;
      hipsBone.rotation.x = -0.10;
      chestBone.rotation.x = 0.12;
      neckBone.rotation.x = 0.20;
      headPivot.rotation.set(0.14 + Math.sin(t * 1.1) * 0.03, Math.sin(t * 0.65) * 0.14, Math.sin(t * 0.85) * 0.05);
      frontL.hip.rotation.x = 0.22;
      frontR.hip.rotation.x = 0.22;
      frontL.ankle.rotation.x = -0.02;
      frontR.ankle.rotation.x = -0.02;
      backL.hip.rotation.x = -0.95;
      backR.hip.rotation.x = -0.95;
      backL.knee.rotation.x = 1.62;
      backR.knee.rotation.x = 1.62;
      backL.ankle.rotation.x = -0.25;
      backR.ankle.rotation.x = -0.25;
      tailBones.forEach((b, i) => {
        b.rotation.x = 0.08;
        b.rotation.y = 0.28 + Math.sin(t * 1.8 - i * 0.4) * 0.08;
      });
    } else if (anim === 'roll') {
      const ph = t * Math.PI * 2 * 0.38;
      bodyPivot.position.y = 0.36 + Math.abs(Math.sin(ph)) * 0.015;
      bodyPivot.rotation.z = Math.sin(ph) * 0.44 + 2.75;
      headPivot.rotation.set(-0.10, Math.sin(ph) * 0.16, Math.sin(ph) * 0.12);
      jawPivot.rotation.x = 0.12;
      frontL.hip.rotation.x = -0.35 + Math.sin(ph * 2) * 0.25;
      frontR.hip.rotation.x = -0.35 - Math.sin(ph * 2) * 0.25;
      backL.hip.rotation.x = 0.22 + Math.sin(ph * 2 + 1) * 0.20;
      backR.hip.rotation.x = 0.22 - Math.sin(ph * 2 + 1) * 0.20;
      tailBones.forEach((b, i) => {
        b.rotation.y = Math.sin(ph * 2 - i * 0.45) * 0.16;
      });
    } else if (anim === 'nap') {
      const br = Math.sin(t * 1.35);
      bodyPivot.position.y = 0.245 + br * 0.006;
      bodyPivot.rotation.x = 0.02;
      headPivot.position.set(0, 0.068, 0.12);
      headPivot.rotation.set(0.20 + br * 0.015, 0.16, 0.12);
      jawPivot.rotation.x = 0.0;
      frontL.hip.rotation.x = -1.48;
      frontR.hip.rotation.x = -1.48;
      frontL.knee.rotation.x = 0.12;
      frontR.knee.rotation.x = 0.12;
      backL.hip.rotation.x = -1.46;
      backR.hip.rotation.x = -1.46;
      backL.knee.rotation.x = 2.25;
      backR.knee.rotation.x = 2.25;
      backL.ankle.rotation.x = -0.78;
      backR.ankle.rotation.x = -0.78;
      tailBones.forEach((b) => {
        b.rotation.x = 0.04;
        b.rotation.y = 0.42;
      });
    } else if (anim === 'curious') {
      const sway = Math.sin(t * 1.35);
      bodyPivot.position.y = BASE_BODY_Y + Math.sin(t * 2.1) * 0.005;
      headPivot.rotation.set(0.05, sway * 0.18, sway * 0.22);
      earPivots[0].rotation.x = -0.18;
      earPivots[1].rotation.x = -0.18;
      const lift = Math.max(0, Math.sin(t * 2.0));
      frontL.hip.rotation.x = -lift * 0.42;
      frontL.knee.rotation.x = lift * 0.28;
      tailBones.forEach((b, i) => {
        b.rotation.y = Math.sin(t * 2.2 - i * 0.45) * 0.12;
      });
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
