import * as THREE from 'three';
import type { TigerAnimationId, TigerConfig, TigerFurId } from '../types/studio';

export interface TigerController {
  root: THREE.Group;
  applyConfig: (config: TigerConfig) => void;
  update: (elapsedSec: number, dt: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

interface TigerPalette {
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
  browShade: string;
}

const TIGER_PALETTES: Record<TigerFurId, TigerPalette> = {
  bengal: {
    base: '#DC6516',
    backShade: '#B2470B',
    cream: '#F9EEDB',
    stripe: '#14100E',
    earInner: '#EBD1BA',
    nose: '#8F3E3A',
    eyeIris: '#FFAE14',
    pawPad: '#261E1B',
    claw: '#F5EFE2',
    mouthInner: '#381318',
    tongue: '#BF4950',
    browShade: '#8E3809',
  },
  siberian: {
    base: '#DDA058',
    backShade: '#BA7C38',
    cream: '#F9F3E9',
    stripe: '#2E2118',
    earInner: '#F2E2D1',
    nose: '#C76F66',
    eyeIris: '#DFB247',
    pawPad: '#3A302B',
    claw: '#F5EFE2',
    mouthInner: '#4A2026',
    tongue: '#D96B70',
    browShade: '#9E662C',
  },
  white: {
    base: '#F1EDE6',
    backShade: '#DDD6C9',
    cream: '#FAF8F4',
    stripe: '#322E2C',
    earInner: '#EBD7CE',
    nose: '#CE8686',
    eyeIris: '#6FB6DE',
    pawPad: '#4A4342',
    claw: '#F7F4EE',
    mouthInner: '#562932',
    tongue: '#DF7F86',
    browShade: '#B8B0A3',
  },
  golden: {
    base: '#EBB060',
    backShade: '#CC8A38',
    cream: '#FBF4E7',
    stripe: '#8A471C',
    earInner: '#F6E2CC',
    nose: '#CE7665',
    eyeIris: '#E2A634',
    pawPad: '#593A2B',
    claw: '#F6F0E4',
    mouthInner: '#52252A',
    tongue: '#DD7276',
    browShade: '#AD7028',
  },
  sumatran: {
    base: '#CD5B18',
    backShade: '#A3410D',
    cream: '#F4E8D4',
    stripe: '#181311',
    earInner: '#EBD1BC',
    nose: '#BA5650',
    eyeIris: '#E29E26',
    pawPad: '#2E2320',
    claw: '#F3ECE0',
    mouthInner: '#421A20',
    tongue: '#D15B62',
    browShade: '#8C3409',
  },
  malayan: {
    base: '#D76F20',
    backShade: '#B35312',
    cream: '#F7EBDA',
    stripe: '#1D1714',
    earInner: '#F1D8C3',
    nose: '#C4625B',
    eyeIris: '#E6A62F',
    pawPad: '#332724',
    claw: '#F4EDE0',
    mouthInner: '#471D23',
    tongue: '#D66168',
    browShade: '#97440D',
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

function createSoftTwoToneGradientMap(): THREE.DataTexture {
  // Bright clean 2-tone cel shading with crisp warm tone (never slate-grey on cream fur!)
  const data = new Uint8Array([224, 224, 224, 255, 255, 255, 255, 255]);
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

/**
 * Torso + Thick Neck flat-vector coat texture.
 * u = 0.25 dorsal spine (+Y), u = 0.75 belly/chest (-Y), u = 0.0 / 0.5 flanks (±X)
 * canvasY = 0 -> neck/head join (tc=1), canvasY = h -> rump (tc=0)
 * Note: Three.js CanvasTexture has flipY = true by default, so uv.y = 1 maps to canvasY = 0!
 */
function createTigerTorsoTexture(
  pal: TigerPalette,
  isSumatran: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich amber dorsal spine fading smoothly into warm cream belly/chest
  for (let x = 0; x < w; x++) {
    const u = x / w;
    const dBack = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25)) * 2; // 0 dorsal, 1 belly
    let col = pal.base;
    if (dBack < 0.24) {
      col = mixHex(pal.backShade, pal.base, dBack / 0.24);
    } else if (dBack > 0.64) {
      col = mixHex(pal.base, pal.cream, smoothstep01((dBack - 0.64) / 0.22));
    }
    ctx.fillStyle = col;
    ctx.fillRect(x, 0, 1, h);
  }

  // Broad cream throat & lower chest bib flowing down between forelegs
  const bibGrad = ctx.createRadialGradient(w * 0.75, h * 0.14, 14, w * 0.75, h * 0.20, 185);
  bibGrad.addColorStop(0, pal.cream);
  bibGrad.addColorStop(0.62, pal.cream);
  bibGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bibGrad;
  ctx.fillRect(0, 0, w, h * 0.58);

  // Subtle cream lower belly edge along flanks
  const bellyGrad = ctx.createLinearGradient(w * 0.56, 0, w * 0.94, 0);
  bellyGrad.addColorStop(0, 'rgba(255,255,255,0)');
  bellyGrad.addColorStop(0.32, pal.cream);
  bellyGrad.addColorStop(0.68, pal.cream);
  bellyGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bellyGrad;
  ctx.fillRect(w * 0.56, h * 0.08, w * 0.38, h * 0.88);

  // Rich warm golden shoulder/rib fur highlight along mid-flanks
  for (const fx of [w * 0.0, w * 0.5, w * 1.0]) {
    const fg = ctx.createRadialGradient(fx, h * 0.34, 18, fx, h * 0.34, 170);
    fg.addColorStop(0, mixHex(pal.base, pal.cream, 0.22));
    fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, w, h);
  }

  // Stylized flat-vector directional fur-grain streaks flowing front-to-back
  const fRng = seededRandom(8831);
  ctx.fillStyle = pal.backShade;
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 160; i++) {
    const sx = fRng() * w;
    const sy = fRng() * h;
    const len = 18 + fRng() * 28;
    ctx.fillRect(sx, sy, 2.2, len);
  }
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = pal.cream;
  for (let i = 0; i < 55; i++) {
    const sx = w * (0.62 + fRng() * 0.26);
    const sy = fRng() * h;
    ctx.fillRect(sx, sy, 2.5, 22 + fRng() * 28);
  }
  ctx.globalAlpha = 1;

  // Bold organic continuous tiger stripes + classic double forks & flank flecks (ZERO seam breaks!)
  const rng = seededRandom(isSumatran ? 5011 : 3197);
  const count = isSumatran ? 17 : 14;
  ctx.fillStyle = pal.stripe;
  for (let i = 0; i < count; i++) {
    const cy = h * (0.04 + (i / (count - 1)) * 0.91);
    const hw = (isSumatran ? 10 : 13) + rng() * 4.5;
    const reachL = 0.24 + rng() * 0.14;
    const reachR = 0.24 + rng() * 0.14;
    const tilt = (rng() - 0.5) * 18;
    const curve = (rng() - 0.5) * 16;

    const dx = w * 0.25;
    const xStart = dx - w * reachL;
    const xEnd = dx + w * reachR;
    // Slight asymmetry using curve offset keeps full thickness smoothly across the dorsal spine
    drawTaperedStripe(ctx, xStart, cy + tilt, xEnd, cy + tilt, hw, 0, curve - tilt * 1.4);
    if (xStart < 0) {
      drawTaperedStripe(ctx, xStart + w, cy + tilt, xEnd + w, cy + tilt, hw, 0, curve - tilt * 1.4);
    }
    if (xEnd > w) {
      drawTaperedStripe(ctx, xStart - w, cy + tilt, xEnd - w, cy + tilt, hw, 0, curve - tilt * 1.4);
    }

    // Classic Bengal split teardrop fork on alternating shoulder & rib stripes
    if (i % 2 === 1 && i > 1 && i < count - 1) {
      const subY = cy + (rng() > 0.5 ? 16 : -16);
      const subReach = 0.14 + rng() * 0.06;
      const subHw = hw * 0.56;
      drawTaperedStripe(ctx, w * 0.11, subY, w * 0.11 - w * subReach, subY + 8, subHw, 0, curve * 0.4);
      drawTaperedStripe(ctx, w * 0.39, subY, w * 0.39 + w * subReach, subY + 8, subHw, 0, curve * 0.4);
      if (w * 0.11 - w * subReach < 0) {
        drawTaperedStripe(ctx, w * 1.11, subY, w * 1.11 - w * subReach, subY + 8, subHw, 0, curve * 0.4);
      }
      if (w * 0.39 + w * subReach > w) {
        drawTaperedStripe(ctx, w * -0.61, subY, w * -0.61 + w * subReach, subY + 8, subHw, 0, curve * 0.4);
      }
    }

    // Subtle organic teardrop flecks along lower ribcage & hip transition
    if (i > 2 && i < count - 2 && rng() > 0.35) {
      const fy = cy + (rng() - 0.5) * 20;
      const fxA = w * (0.04 + rng() * 0.06);
      const fxB = w * (0.46 - rng() * 0.06);
      ctx.beginPath();
      ctx.ellipse(fxA, fy, 4.5 + rng() * 3, 12 + rng() * 7, 0.2, 0, Math.PI * 2);
      ctx.ellipse(fxB, fy, 4.5 + rng() * 3, 12 + rng() * 7, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dark spine saddle stripe flowing from neck join over shoulder withers
  drawTaperedStripe(ctx, w * 0.25, 0, w * 0.25, h * 0.30, 10.5);
  // Crisp continuous shoulder contour arch curving smoothly over the withers
  drawTaperedStripe(ctx, w * 0.05, h * 0.23, w * 0.45, h * 0.23, 9.5, 0, -h * 0.12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Continuous muscular leg texture:
 * u=0.0 (+X outer) / 0.5 (-X inner), u=0.25 (+Z front) / 0.75 (-Z back)
 * canvasY = 0 -> top scapula/thigh (tc=0), canvasY = h -> paw base (tc=1)
 */
function createTigerLegTexture(
  pal: TigerPalette,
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
  grad.addColorStop(0.55, pal.base);
  grad.addColorStop(0.84, mixHex(pal.base, pal.cream, 0.35));
  grad.addColorStop(0.95, pal.cream);
  grad.addColorStop(1.0, pal.cream);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Cream inner thigh / forearm edge
  const innerCenter = isLeft ? w * 0.5 : 0;
  const drawInner = (cx: number) => {
    const ig = ctx.createLinearGradient(cx - 64, 0, cx + 64, 0);
    ig.addColorStop(0, 'rgba(255,255,255,0)');
    ig.addColorStop(0.45, pal.cream);
    ig.addColorStop(0.55, pal.cream);
    ig.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = ig;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(0, h * 0.16, w, h * 0.84);
    ctx.globalAlpha = 1;
  };
  drawInner(innerCenter);
  if (!isLeft) drawInner(w);

  // Subtle vertical fur-grain strokes down muscular forearm & thigh
  const lfRng = seededRandom(isLeft ? 3021 : 6143);
  ctx.fillStyle = pal.backShade;
  ctx.globalAlpha = 0.20;
  for (let i = 0; i < 65; i++) {
    ctx.fillRect(lfRng() * w, lfRng() * h * 0.85, 2, 16 + lfRng() * 24);
  }
  ctx.globalAlpha = 1;

  // Crisp SEAMLESS tiger leg stripes wrapping smoothly around the outer & front faces!
  ctx.fillStyle = pal.stripe;
  const rows = isSumatran ? 9 : 7;
  const rng = seededRandom(isLeft ? 4409 : 7193);
  const drawSeamlessBand = (cx: number, y: number, span: number, tilt: number, hw: number, curve: number) => {
    // One continuous stroke centered at cx so full thickness wraps smoothly with zero center pinch
    drawTaperedStripe(ctx, cx - span, y + tilt, cx + span, y + tilt, hw, 0, curve - tilt * 1.6);
  };
  for (let r = 0; r < rows; r++) {
    const y = h * (0.09 + (r / rows) * 0.65);
    const hw = 9.0 + rng() * 4.5;
    const span = w * (0.29 + rng() * 0.08);
    const tilt = (rng() - 0.5) * 16;
    const curve = (rng() - 0.5) * 10;
    if (isLeft) {
      drawSeamlessBand(0, y, span, tilt, hw, curve);
      drawSeamlessBand(w, y, span, tilt, hw, curve);
      // Tiny wrist/ankle tick spots on lower outer leg
      if (r >= rows - 2) {
        ctx.beginPath();
        ctx.ellipse(0, y + 26, 6, 4, 0, 0, Math.PI * 2);
        ctx.ellipse(w, y + 26, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      drawSeamlessBand(w * 0.5, y, span, tilt, hw, curve);
      if (r >= rows - 2) {
        ctx.beginPath();
        ctx.ellipse(w * 0.5, y + 26, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Soft knuckle-crease shading across paw bridge
  ctx.fillStyle = pal.backShade;
  ctx.globalAlpha = 0.25;
  for (let k = -1; k <= 1; k++) {
    const kx = w * 0.25 + k * 14;
    ctx.fillRect(kx - 1.5, h * 0.89, 3, h * 0.09);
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

/**
 * Tail texture: 8 bold iconic rings terminating in a crisp jet-dark tip!
 * canvasY = 0 -> root (uv.y = 1), canvasY = h -> tip (uv.y = 0)
 */
function createTigerTailTexture(pal: TigerPalette, maxAniso: number): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, w, h);

  // Subtle lighter cream underside near base
  ctx.fillStyle = pal.cream;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(w * 0.65, 0, w * 0.20, h * 0.52);
  ctx.globalAlpha = 1;

  // 10 crisp graduated alternating tiger tail rings flowing into deep velvet jet-black tip
  ctx.fillStyle = pal.stripe;
  const rings = 10;
  for (let i = 0; i < rings; i++) {
    const y = h * (0.06 + i * 0.080);
    const bandH = h * (i % 2 === 0 ? 0.036 : 0.028);
    ctx.fillRect(0, y, w, bandH);
  }
  ctx.fillRect(0, h * 0.85, w, h * 0.15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Anatomical tiger head texture mapped cleanly across the sculpted feline wedge skull
 * using spherical-front projection: (u=0.5, canvasY=h*0.46) = center between eyes/bridge!
 */
function createTigerHeadTexture(pal: TigerPalette, maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, w, h);

  // Rich predatory forehead depth & dark menacing nose-bridge contour
  const crownGrad = ctx.createRadialGradient(w * 0.5, h * 0.16, 16, w * 0.5, h * 0.28, 210);
  crownGrad.addColorStop(0, pal.backShade);
  crownGrad.addColorStop(0.55, pal.base);
  crownGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crownGrad;
  ctx.fillRect(0, 0, w, h * 0.62);

  // Subtle cream lower jaw & cheek highlight (integrated naturally — NOT white ear-flaps!)
  for (const cx of [w * 0.19, w * 0.81]) {
    const cg = ctx.createRadialGradient(cx, h * 0.68, 12, cx, h * 0.68, 118);
    cg.addColorStop(0, pal.cream);
    cg.addColorStop(0.45, pal.cream);
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, w, h);
  }

  // Tight cream muzzle chin area (angular snout read)
  ctx.fillStyle = pal.cream;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.76, 112, 74, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sharp fierce predator brow furrow shadow dipping tightly between the eyes
  ctx.fillStyle = pal.backShade;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.48);
  ctx.lineTo(w * 0.36, h * 0.30);
  ctx.lineTo(w * 0.64, h * 0.30);
  ctx.closePath();
  ctx.fill();

  // Iconic bright Bengal cream supraorbital brow spots nestled tightly right above inner eye corners
  ctx.fillStyle = pal.cream;
  ctx.beginPath();
  ctx.ellipse(w * 0.38, h * 0.33, 22, 9.5, -0.28, 0, Math.PI * 2);
  ctx.ellipse(w * 0.62, h * 0.33, 22, 9.5, 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Subtle dark philtrum split below nose pad
  ctx.fillStyle = pal.stripe;
  drawTaperedStripe(ctx, w * 0.5, h * 0.63, w * 0.5, h * 0.72, 4.5);

  // Bold aggressive "Wang" crown trident + continuous curved angry brow bar!
  drawTaperedStripe(ctx, w * 0.5, h * 0.04, w * 0.5, h * 0.44, 13);
  drawTaperedStripe(ctx, w * 0.30, h * 0.12, w * 0.70, h * 0.12, 10.5);
  drawTaperedStripe(ctx, w * 0.22, h * 0.22, w * 0.78, h * 0.22, 10.5, 0, h * 0.14);
  // Painted curved snarl wrinkle arcs across the upper nose bridge (integrated cleanly into coat!)
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const wy = h * (0.495 + i * 0.042);
    const halfSpan = w * (0.048 + i * 0.011);
    const arch = 7.5 + i * 1.5;
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = pal.backShade;
    drawTaperedStripe(ctx, w * 0.5 - halfSpan, wy + 5.5, w * 0.5 + halfSpan, wy + 5.5, 4.2, 0, -arch);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = pal.stripe;
    drawTaperedStripe(ctx, w * 0.5 - halfSpan, wy, w * 0.5 + halfSpan, wy, 3.0, 0, -arch);
  }
  ctx.restore();
  // Fierce scowling V-brows, curved inner tear-track lines & radiating jagged cheek blades!
  for (const s of [-1, 1]) {
    drawTaperedStripe(ctx, w * 0.5 + s * 14, h * 0.40, w * 0.5 + s * 120, h * 0.27, 13, 0, 9);
    drawTaperedStripe(ctx, w * 0.5 + s * 136, h * 0.14, w * 0.5 + s * 62, h * 0.31, 9.5);
    // Bold curved inner-eye tear-track lines slashing sharply down along the snout
    drawTaperedStripe(ctx, w * 0.5 + s * 36, h * 0.42, w * 0.5 + s * 56, h * 0.62, 7.5, s * -6, 6);
    drawTaperedStripe(ctx, w * 0.5 + s * 22, h * 0.46, w * 0.5 + s * 34, h * 0.58, 4.8);
    // Multi-row bold radiating cheek-flame stripes
    drawTaperedStripe(ctx, w * 0.5 + s * 244, h * 0.28, w * 0.5 + s * 108, h * 0.39, 10.5);
    drawTaperedStripe(ctx, w * 0.5 + s * 248, h * 0.40, w * 0.5 + s * 96, h * 0.48, 13);
    drawTaperedStripe(ctx, w * 0.5 + s * 250, h * 0.52, w * 0.5 + s * 92, h * 0.57, 13.5);
    drawTaperedStripe(ctx, w * 0.5 + s * 238, h * 0.64, w * 0.5 + s * 108, h * 0.67, 12);
    drawTaperedStripe(ctx, w * 0.5 + s * 212, h * 0.76, w * 0.5 + s * 124, h * 0.77, 10.5);
    // Fierce dark war-paint eyeliner slashing outward from each eye corner
    drawTaperedStripe(ctx, w * 0.5 + s * 36, h * 0.41, w * 0.5 + s * 136, h * 0.32, 10);
    drawTaperedStripe(ctx, w * 0.5 + s * 38, h * 0.45, w * 0.5 + s * 122, h * 0.49, 7);
  }

  // Dark whisker pore lines
  ctx.globalAlpha = 0.88;
  for (const s of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(w * 0.5 + s * (26 + c * 13), h * (0.66 + r * 0.036), 3.0, 0, Math.PI * 2);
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
 * REFERENCE-MATCHED TIGER TORSO + THICK BULL NECK + HIGH WITHERS HUMP
 * Coordinates centered around bodyPivot.y = 0.72m:
 *   Local y = 0.00 -> world y = 0.72m
 *   Local y = -0.26 -> world y = 0.46m (deep sternum / belly)
 *   Local y = +0.26 -> world y = 0.98m (proud high shoulder hump & neck crest!)
 * Runs continuously from rump (z = -0.66m) straight into rear of skull (z = +0.76m).
 */
function createTigerTorsoGeo(): THREE.BufferGeometry {
  const rings = 42;
  const radialSegs = 28;
  const stride = radialSegs + 1;
  const zStart = -0.66;
  const totalLen = 1.42; // ends at z = +0.76 (directly inside rear skull!)

  // Strictly ascending keys tc: 0 (rump) -> 1 (thick neck joining skull)
  const keys = [0.0, 0.06, 0.14, 0.25, 0.40, 0.56, 0.70, 0.79, 0.88, 0.95, 1.0];
  // Cross-section half-width (muscular croup, slightly tapered waist, broad powerful chest & thick neck)
  const rxKeys = [0.06, 0.175, 0.228, 0.222, 0.205, 0.222, 0.255, 0.250, 0.215, 0.180, 0.155];
  // Top line: rounded croup -> smooth lumbar -> proud high shoulder hump (withers!) -> level thick neck crest!
  const yTopKeys = [0.08, 0.145, 0.170, 0.165, 0.158, 0.172, 0.240, 0.262, 0.258, 0.260, 0.248];
  // Bottom line: tucked rump -> subtle belly pouch -> deep muscular barrel chest -> heavy sloping throat!
  const yBotKeys = [-0.02, -0.14, -0.21, -0.268, -0.262, -0.248, -0.265, -0.248, -0.125, 0.005, 0.068];

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const skinIndices = new Uint16Array((rings + 1) * stride * 4);
  const skinWeights = new Float32Array((rings + 1) * stride * 4);

  // 4 spine bones: 0=hips (-0.44), 1=midSpine (-0.06), 2=chest (+0.40), 3=neck (+0.64)
  const boneStops = [0.22, 0.52, 0.80, 1.0];

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const z = zStart + tc * totalLen;
    const rx = sampleKeyedProfile(keys, rxKeys, tc, 0.015);
    const yTop = sampleKeyedProfile(keys, yTopKeys, tc);
    const yBot = sampleKeyedProfile(keys, yBotKeys, tc);
    const cy = 0.5 * (yTop + yBot);
    const ryHalf = Math.max(0.015, 0.5 * (yTop - yBot));
    const pole = i === 0 || i === rings;

    // Smooth integrated shoulder-blade & hip muscle fullness carved directly into the torso mesh!
    const isShoulder = smoothstep01((tc - 0.62) / 0.16) * (1 - smoothstep01((tc - 0.86) / 0.12));
    const isHip = smoothstep01((tc - 0.06) / 0.10) * (1 - smoothstep01((tc - 0.28) / 0.12));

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

      // Continuous sculpted muscle bulge across shoulder & hip walls (zero separate floating blocks!)
      const flankBias = Math.abs(cT) * Math.max(0, 1 - Math.abs(sT - 0.22));
      const musBulge = 1 + 0.08 * isShoulder * flankBias + 0.06 * isHip * flankBias;
      const topFullness = sT > 0 ? 1 + 0.06 * isShoulder * (1 - Math.abs(sT)) : 0.96;
      const x = pole ? 0.004 * cT : cT * rx * topFullness * musBulge;
      const y = pole ? cy + 0.004 * sT : cy + sT * ryHalf;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      // uv.y = tc -> neck (tc=1) maps to canvasY=0, rump (tc=0) maps to canvasY=h!
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tc;

      let slot = 0;
      for (let bi = 0; bi < 4; bi++) {
        if (rawW[bi] > 0.001 && slot < 4) {
          skinIndices[idx * 4 + slot] = bi;
          skinWeights[idx * 4 + slot] = rawW[bi];
          slot++;
        }
      }
    }
  }

  // Outward winding for -Z -> +Z tube: (a, b, c), (b, d, c)
  const indices: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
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
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(0, 0, 1)
  );
  return geo;
}

/**
 * SOLID CLOSED-TOP MUSCULAR LEG + ANKLE + SCULPTED J-SHAPED FELINE PAW
 * Smooth spherical dome cap curves inward straight into the torso ribcage/pelvis —
 * ZERO hollow open edges, ZERO protruding wings/rims!
 */
function createTigerLimbWithPawGeo(isFront: boolean, isLeft: boolean): THREE.BufferGeometry {
  const rings = 32;
  const radialSegs = 24;
  const stride = radialSegs + 1;
  const side = isLeft ? 1 : -1;

  // Strictly ascending t: 0 (closed dome center inside torso) -> 1 (paw tip front edge at ground)
  const keys = [0.0, 0.04, 0.11, 0.22, 0.36, 0.50, 0.64, 0.77, 0.85, 0.92, 0.97, 1.0];

  // Vertical Y path from closed dome inside body down to -0.64 (exact ground level!)
  const yKeys = isFront
    ? [0.165, 0.158, 0.115, 0.01, -0.13, -0.27, -0.42, -0.54, -0.602, -0.618, -0.615, -0.618]
    : [0.165, 0.158, 0.110, 0.00, -0.14, -0.28, -0.41, -0.525, -0.598, -0.616, -0.614, -0.618];

  // Authentic Z sweep matching the ZBrush reference silhouette (back thigh stays neatly inside rump!)
  const zOffKeys = isFront
    ? [0.010, 0.014, 0.018, 0.016, -0.014, -0.032, -0.036, -0.022, 0.018, 0.072, 0.112, 0.130]
    : [0.018, 0.020, 0.024, 0.022, -0.020, -0.098, -0.158, -0.112, -0.060, -0.008, 0.034, 0.052];

  // Smooth closed-dome X half-width (tapers cleanly to a solid pole inside torso — NEVER open!)
  const rxKeys = isFront
    ? [0.005, 0.052, 0.096, 0.110, 0.100, 0.084, 0.071, 0.065, 0.068, 0.076, 0.068, 0.024]
    : [0.005, 0.054, 0.098, 0.112, 0.100, 0.082, 0.066, 0.060, 0.062, 0.072, 0.064, 0.022];

  // Smooth closed-dome Z half-depth (powerful feline thigh & hock tucked flush inside pelvis!)
  const rzKeys = isFront
    ? [0.005, 0.062, 0.115, 0.132, 0.114, 0.092, 0.076, 0.070, 0.062, 0.052, 0.042, 0.018]
    : [0.005, 0.068, 0.128, 0.148, 0.132, 0.108, 0.084, 0.066, 0.058, 0.050, 0.040, 0.016];

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const skinIndices = new Uint16Array((rings + 1) * stride * 4);
  const skinWeights = new Float32Array((rings + 1) * stride * 4);

  const spinePts: THREE.Vector3[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    // Tuck upper dome smoothly inward toward spine centerline so shoulder/thigh blends seamlessly!
    const inward = (1 - smoothstep01(t / 0.28)) * (isFront ? 0.062 : 0.068);
    spinePts.push(
      new THREE.Vector3(
        -side * inward,
        sampleKeyedProfile(keys, yKeys, t),
        sampleKeyedProfile(keys, zOffKeys, t)
      )
    );
  }

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const p = spinePts[i];
    const pPrev = spinePts[Math.max(0, i - 1)];
    const pNext = spinePts[Math.min(rings, i + 1)];
    const tang = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
    const nFwd = new THREE.Vector3(0, tang.z, -tang.y).normalize();

    const rx = sampleKeyedProfile(keys, rxKeys, t, 0.004);
    const rz = sampleKeyedProfile(keys, rzKeys, t, 0.004);
    const isPawZone = smoothstep01((t - 0.80) / 0.12);

    let w0 = 0;
    let w1 = 0;
    let w2 = 0;
    if (t < 0.36) {
      w0 = 1;
    } else if (t < 0.54) {
      const s = smoothstep01((t - 0.36) / 0.18);
      w0 = 1 - s;
      w1 = s;
    } else if (t < 0.78) {
      w1 = 1;
    } else if (t < 0.88) {
      const s = smoothstep01((t - 0.78) / 0.10);
      w1 = 1 - s;
      w2 = s;
    } else {
      w2 = 1;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      let toeBump = 1.0;
      if (t > 0.86 && t < 0.99 && sT > -0.15) {
        const toeZone = Math.sin(((t - 0.86) / 0.13) * Math.PI);
        toeBump = 1.0 + 0.08 * toeZone * Math.cos(cT * Math.PI * 3.8);
      }

      const poleScale = i === 0 ? 0.2 : i === rings ? 0.4 : 1.0;
      const x = p.x + cT * rx * poleScale;
      let y = p.y + sT * nFwd.y * rz * toeBump;
      const z = p.z + sT * nFwd.z * rz * toeBump;

      if (isPawZone > 0.01 && y < -0.64) {
        y = -0.64;
      } else if (isPawZone > 0.5 && sT < -0.35) {
        y = THREE.MathUtils.lerp(y, -0.64, isPawZone * 0.75);
      }

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t;

      let slot = 0;
      const ws = [w0, w1, w2];
      for (let bi = 0; bi < 3; bi++) {
        if (ws[bi] > 0.001 && slot < 4) {
          skinIndices[idx * 4 + slot] = bi;
          skinWeights[idx * 4 + slot] = ws[bi];
          slot++;
        }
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
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs, new THREE.Vector3(-side * 0.6, 0.8, 0).normalize(), new THREE.Vector3(0, 0, 1));
  return geo;
}

/**
 * REFERENCE-MATCHED SWEEPING S-CURVE TIGER TAIL (4-bone SkinnedMesh).
 * Matches the exact curve in the ZBrush image: exits upper rump smoothly, drops in a graceful arc
 * behind the hocks to ~37cm off the ground, and curls gently upward with a thick rounded dark tip!
 */
function createTigerTailGeo(): THREE.BufferGeometry {
  const rings = 28;
  const radialSegs = 14;
  const stride = radialSegs + 1;

  // Local curve starting at tailRoot (0, 0, 0) -> world (0, 0.81, -0.55)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.04),
    new THREE.Vector3(0, -0.05, -0.14),
    new THREE.Vector3(0, -0.24, -0.27),
    new THREE.Vector3(0, -0.42, -0.39),
    new THREE.Vector3(0, -0.43, -0.55),
    new THREE.Vector3(0, -0.32, -0.68),
  ]);
  const pts = curve.getPoints(rings);

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const skinIndices = new Uint16Array((rings + 1) * stride * 4);
  const skinWeights = new Float32Array((rings + 1) * stride * 4);

  const stops = [0.24, 0.50, 0.76, 1.0];
  const worldX = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(rings, i + 1)];
    const tang = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
    const up = new THREE.Vector3().crossVectors(worldX, tang).normalize();

    // Thick muscular base gently tapering to plump rounded feline tip (not needle thin!)
    const r =
      i === rings
        ? 0.008
        : i === rings - 1
          ? 0.032
          : THREE.MathUtils.lerp(0.052, 0.038, tc) * (tc > 0.90 ? 1 - (tc - 0.90) * 1.4 : 1);

    const rawW = [0, 0, 0, 0];
    if (tc <= stops[0]) rawW[0] = 1;
    else if (tc <= stops[1]) {
      const s = smoothstep01((tc - stops[0]) / (stops[1] - stops[0]));
      rawW[0] = 1 - s;
      rawW[1] = s;
    } else if (tc <= stops[2]) {
      const s = smoothstep01((tc - stops[1]) / (stops[2] - stops[1]));
      rawW[1] = 1 - s;
      rawW[2] = s;
    } else {
      const s = smoothstep01((tc - stops[2]) / (stops[3] - stops[2]));
      rawW[2] = 1 - s;
      rawW[3] = s;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const th = u * Math.PI * 2;
      const idx = i * stride + j;
      positions[idx * 3] = Math.cos(th) * r;
      positions[idx * 3 + 1] = p.y + Math.sin(th) * r * up.y;
      positions[idx * 3 + 2] = p.z + Math.sin(th) * r * up.z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - tc;

      let slot = 0;
      for (let bi = 0; bi < 4; bi++) {
        if (rawW[bi] > 0.001 && slot < 4) {
          skinIndices[idx * 4 + slot] = bi;
          skinWeights[idx * 4 + slot] = rawW[bi];
          slot++;
        }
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
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs, new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0.7, -0.7).normalize());
  return geo;
}

/**
 * REFERENCE-MATCHED SCULPTED FELINE WEDGE HEAD (NO teddy-bear sphere!)
 * Local origin sits at neck-skull join (world ~ 0, 0.85, 0.74).
 * Matches the ZBrush side silhouette EXACTLY:
 *   - High flat cranium flowing straight back into the thick bull neck crest
 *   - ~48° crisp downward slope along forehead & broad Roman nose bridge
 *   - Heavy square-rounded muzzle tip descending forward/down (+Z = +0.26, y = -0.07)
 *   - Wide powerful cheekbones framing swept-back feline cheek ruffs!
 */
function createTigerSkullGeo(): THREE.BufferGeometry {
  const rings = 26;
  const radialSegs = 28;
  const stride = radialSegs + 1;

  // Strictly ascending tc: 0 (rear skull inside neck) -> 1 (heavy square snout tip!)
  const keys = [0.0, 0.14, 0.30, 0.48, 0.66, 0.82, 0.94, 1.0];
  const zKeys = [-0.14, -0.06, 0.02, 0.095, 0.165, 0.218, 0.258, 0.275];
  // Broad fierce cheekbones flaring wide at the jaw angle (NO separate hanging white sausage cheeks!)
  const rxKeys = [0.160, 0.178, 0.190, 0.162, 0.120, 0.098, 0.082, 0.026];
  // Low intimidating flat cranium sloping fiercely into heavy Roman muzzle bridge!
  const yTopKeys = [0.122, 0.132, 0.126, 0.092, 0.044, 0.004, -0.026, -0.056];
  // Heavy angular jaw tapering squarely forward to upper lip
  const yBotKeys = [-0.148, -0.156, -0.142, -0.120, -0.106, -0.100, -0.095, -0.072];

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const z = sampleKeyedProfile(keys, zKeys, tc);
    const rx = sampleKeyedProfile(keys, rxKeys, tc, 0.015);
    const yTop = sampleKeyedProfile(keys, yTopKeys, tc);
    const yBot = sampleKeyedProfile(keys, yBotKeys, tc);
    const cy = 0.5 * (yTop + yBot);
    const ry = Math.max(0.015, 0.5 * (yTop - yBot));
    const pole = i === 0 || i === rings;

    // Angular squared brow + swept cheekbones + heavy big-cat muzzle block
    const squareMuzzle = smoothstep01((tc - 0.50) / 0.35);
    const cheekFlare = smoothstep01((tc - 0.08) / 0.20) * (1 - smoothstep01((tc - 0.36) / 0.20));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const th = u * Math.PI * 2;
      const cT = Math.cos(th);
      const sT = Math.sin(th);

      // Subtle angular predator cheek sweep along lower sides
      const jowlWidening = sT < 0 ? 1 + 0.14 * cheekFlare * Math.abs(cT) * (-sT) : 1;
      const xShape = cT * jowlWidening * (1 + 0.10 * squareMuzzle * Math.abs(sT));
      const yShape = sT * (1 + (sT > 0 ? 0.04 : -0.02) * squareMuzzle);

      const idx = i * stride + j;
      positions[idx * 3] = pole ? 0.003 * cT : xShape * rx;
      positions[idx * 3 + 1] = pole ? cy + 0.003 * sT : cy + yShape * ry;
      positions[idx * 3 + 2] = z;

      const nx = THREE.MathUtils.clamp(0.5 + (positions[idx * 3] / 0.38), 0, 1);
      const ny = THREE.MathUtils.clamp(0.50 + (positions[idx * 3 + 1] / 0.29), 0, 1);
      uvs[idx * 2] = nx;
      uvs[idx * 2 + 1] = ny;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs, new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -0.35, 0.94).normalize());
  return geo;
}

export function createFlatCastTiger(
  initialConfig: TigerConfig,
  maxAnisotropy = 4
): TigerController {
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
  root.name = 'FlatCastTiger';

  const tigerRoot = new THREE.Group();
  tigerRoot.name = 'TigerRig';
  tigerRoot.rotation.order = 'YXZ';
  root.add(tigerRoot);

  const gradientMap = trackTex(createSoftTwoToneGradientMap());
  const outlineMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#1F1B18', side: THREE.BackSide })
  );

  const initPal = TIGER_PALETTES[initialConfig.fur];
  const makePair = (color: string, rough = 0.90) => ({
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
      const p = TIGER_PALETTES[fur];
      const isSum = fur === 'sumatran';
      torsoTexCache.set(fur, trackTex(createTigerTorsoTexture(p, isSum, maxAnisotropy)));
      legLTexCache.set(fur, trackTex(createTigerLegTexture(p, isSum, true, maxAnisotropy)));
      legRTexCache.set(fur, trackTex(createTigerLegTexture(p, isSum, false, maxAnisotropy)));
      tailTexCache.set(fur, trackTex(createTigerTailTexture(p, maxAnisotropy)));
      headTexCache.set(fur, trackTex(createTigerHeadTexture(p, maxAnisotropy)));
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
  const noseMats = makePair(initPal.nose, 0.65);
  const irisMats = makePair(initPal.eyeIris, 0.55);
  const clawMats = makePair(initPal.claw, 0.55);
  const padMats = makePair(initPal.pawPad, 0.92);
  const mouthInnerMat = trackMat(new THREE.MeshBasicMaterial({ color: initPal.mouthInner }));
  const tongueMat = trackMat(new THREE.MeshToonMaterial({ color: initPal.tongue, gradientMap }));
  const pupilMat = trackMat(new THREE.MeshBasicMaterial({ color: '#141210' }));
  const catchMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  const whiskerMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FAF5EB' }));
  const browMat = makePair(initPal.browShade, 0.90);

  const matBindings: Array<{
    mesh: THREE.Mesh | THREE.SkinnedMesh;
    toon: THREE.Material;
    pbr: THREE.Material;
  }> = [];
  const outlineMeshes: THREE.Object3D[] = [];

  let currentConfig: TigerConfig = { ...initialConfig };
  let exportPBR = false;

  const bindMesh = <T extends THREE.Mesh | THREE.SkinnedMesh>(
    mesh: T,
    pair: { toon: THREE.Material; pbr: THREE.Material }
  ): T => {
    mesh.material = currentConfig.shadingMode === 'toon' ? pair.toon : pair.pbr;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    matBindings.push({ mesh, toon: pair.toon, pbr: pair.pbr });
    return mesh;
  };

  const addOutlineShell = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    thickness: number,
    skel?: THREE.Skeleton
  ) => {
    const og = trackGeo(geo.clone());
    const p = og.attributes.position as THREE.BufferAttribute;
    const n = og.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(
        i,
        p.getX(i) + n.getX(i) * thickness,
        p.getY(i) + n.getY(i) * thickness,
        p.getZ(i) + n.getZ(i) * thickness
      );
    }
    p.needsUpdate = true;
    let m: THREE.Object3D;
    if (skel) {
      const sm = new THREE.SkinnedMesh(og, outlineMat);
      sm.frustumCulled = false;
      m = sm;
      m.visible = currentConfig.showOutline;
      parent.add(m);
      tigerRoot.updateMatrixWorld(true);
      sm.bind(skel);
    } else {
      m = new THREE.Mesh(og, outlineMat);
      m.visible = currentConfig.showOutline;
      parent.add(m);
    }
    outlineMeshes.push(m);
  };

  // --- Torso Root & 4-Bone Spine (exact grounding: bodyPivot y = 0.72) ---
  const BASE_Y = 0.72;
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'TigerBodyPivot';
  bodyPivot.position.set(0, BASE_Y, 0);
  tigerRoot.add(bodyPivot);

  const hipsBone = new THREE.Bone();
  hipsBone.position.set(0, 0, -0.44);
  bodyPivot.add(hipsBone);

  const midSpineBone = new THREE.Bone();
  midSpineBone.position.set(0, 0, 0.38); // world z = -0.06
  hipsBone.add(midSpineBone);

  const chestBone = new THREE.Bone();
  chestBone.position.set(0, 0, 0.46); // world z = +0.40
  midSpineBone.add(chestBone);

  const neckBone = new THREE.Bone();
  neckBone.position.set(0, 0.13, 0.24); // world (0, 0.85, +0.64) — massive bull neck level with hump!
  chestBone.add(neckBone);

  bodyPivot.updateMatrixWorld(true);
  const torsoSkel = new THREE.Skeleton([hipsBone, midSpineBone, chestBone, neckBone]);

  const torsoGeo = trackGeo(createTigerTorsoGeo());
  const torsoMesh = bindMesh(new THREE.SkinnedMesh(torsoGeo, torsoMats.toon), torsoMats);
  torsoMesh.frustumCulled = false;
  bodyPivot.add(torsoMesh);
  tigerRoot.updateMatrixWorld(true);
  torsoMesh.bind(torsoSkel);
  addOutlineShell(bodyPivot, torsoGeo, 0.010, torsoSkel);

  // --- 4 Continuous Solid Closed-Top Muscular Limbs with Multi-Toe Sculpted Paws ---
  const frontLegGeoL = trackGeo(createTigerLimbWithPawGeo(true, true));
  const frontLegGeoR = trackGeo(createTigerLimbWithPawGeo(true, false));
  const backLegGeoL = trackGeo(createTigerLimbWithPawGeo(false, true));
  const backLegGeoR = trackGeo(createTigerLimbWithPawGeo(false, false));
  const toeCushionGeo = trackGeo(new THREE.SphereGeometry(0.023, 10, 8));
  const toePadGeo = trackGeo(new THREE.SphereGeometry(0.015, 8, 6));
  const clawGeo = trackGeo(new THREE.ConeGeometry(0.0085, 0.030, 6));
  clawGeo.rotateX(Math.PI * 0.62);

  const makeLeg = (
    name: string,
    parentBone: THREE.Bone,
    mountPos: [number, number, number],
    isFront: boolean,
    isLeft: boolean
  ) => {
    const legGrp = new THREE.Group();
    legGrp.name = name;
    legGrp.position.set(...mountPos);
    parentBone.add(legGrp);

    const upper = new THREE.Bone();
    upper.position.set(0, 0, 0);
    legGrp.add(upper);

    const lower = new THREE.Bone();
    lower.position.set(0, -0.30, isFront ? -0.02 : -0.06);
    upper.add(lower);

    const paw = new THREE.Bone();
    paw.position.set(0, -0.28, isFront ? 0.02 : -0.04);
    lower.add(paw);

    // Flush dark central metacarpal heel pad
    const padGeo = trackGeo(new THREE.CylinderGeometry(0.046, 0.052, 0.010, 12));
    const pad = bindMesh(new THREE.Mesh(padGeo, padMats.toon), padMats);
    pad.position.set(0, -0.055, isFront ? 0.068 : 0.088);
    paw.add(pad);

    // 4 sculpted plump feline toe cushions + dark digital pads + curved sharp ivory claws!
    const toeXs = [-0.042, -0.015, 0.015, 0.042];
    const toeZs = isFront ? [0.106, 0.122, 0.122, 0.106] : [0.120, 0.136, 0.136, 0.120];
    toeXs.forEach((tx, idx) => {
      const toe = bindMesh(new THREE.Mesh(toeCushionGeo, creamMats.toon), creamMats);
      toe.scale.set(0.76, 0.72, 1.15);
      toe.position.set(tx, -0.044, toeZs[idx] - 0.008);
      paw.add(toe);

      const tp = bindMesh(new THREE.Mesh(toePadGeo, padMats.toon), padMats);
      tp.scale.set(0.85, 0.35, 1.05);
      tp.position.set(tx, -0.056, toeZs[idx] - 0.002);
      paw.add(tp);

      const cl = bindMesh(new THREE.Mesh(clawGeo, clawMats.toon), clawMats);
      cl.position.set(tx, -0.044, toeZs[idx] + 0.015);
      paw.add(cl);
    });

    legGrp.updateMatrixWorld(true);
    const skel = new THREE.Skeleton([upper, lower, paw]);
    const lGeo = isFront ? (isLeft ? frontLegGeoL : frontLegGeoR) : (isLeft ? backLegGeoL : backLegGeoR);
    const lMats = isLeft ? legLMats : legRMats;
    const lMesh = bindMesh(new THREE.SkinnedMesh(lGeo, lMats.toon), lMats);
    lMesh.frustumCulled = false;
    legGrp.add(lMesh);
    tigerRoot.updateMatrixWorld(true);
    lMesh.bind(skel);
    addOutlineShell(legGrp, lGeo, 0.008, skel);

    return { legGrp, upper, lower, paw };
  };

  // Leg mounts tucked cleanly inside torso ribcage/pelvis so zero hollow rim or gap ever appears!
  const frontL = makeLeg('FrontLeftLeg', chestBone, [0.140, -0.08, 0.05], true, true);
  const frontR = makeLeg('FrontRightLeg', chestBone, [-0.140, -0.08, 0.05], true, false);
  const backL = makeLeg('BackLeftLeg', hipsBone, [0.132, -0.08, 0.04], false, true);
  const backR = makeLeg('BackRightLeg', hipsBone, [-0.132, -0.08, 0.04], false, false);

  // --- Seamless 4-Bone Sweeping S-Curve Striped Tail ---
  const tailGrp = new THREE.Group();
  tailGrp.name = 'TigerTail';
  tailGrp.position.set(0, 0.09, -0.11); // world (0, 0.81, -0.55)
  hipsBone.add(tailGrp);

  const t0 = new THREE.Bone();
  t0.position.set(0, 0, 0);
  tailGrp.add(t0);
  const t1 = new THREE.Bone();
  t1.position.set(0, -0.16, -0.22);
  t0.add(t1);
  const t2 = new THREE.Bone();
  t2.position.set(0, -0.24, -0.20);
  t1.add(t2);
  const t3 = new THREE.Bone();
  t3.position.set(0, 0.06, -0.20);
  t2.add(t3);

  tailGrp.updateMatrixWorld(true);
  const tailSkel = new THREE.Skeleton([t0, t1, t2, t3]);
  const tailGeo = trackGeo(createTigerTailGeo());
  const tailMesh = bindMesh(new THREE.SkinnedMesh(tailGeo, tailMats.toon), tailMats);
  tailMesh.frustumCulled = false;
  tailGrp.add(tailMesh);
  tigerRoot.updateMatrixWorld(true);
  tailMesh.bind(tailSkel);
  addOutlineShell(tailGrp, tailGeo, 0.007, tailSkel);

  // --- Fierce Predatory Flat-Vector Tiger Head (NO cartoon brows, NO round donut ears, NO drooping blobs!) ---
  const headPivot = new THREE.Group();
  headPivot.name = 'TigerHead';
  headPivot.position.set(0, 0.0, 0.10); // world (0, 0.85, +0.74)
  neckBone.add(headPivot);

  const skullGeo = trackGeo(createTigerSkullGeo());
  const skull = bindMesh(new THREE.Mesh(skullGeo, headMats.toon), headMats);
  headPivot.add(skull);
  addOutlineShell(headPivot, skullGeo, 0.008);

  // Broad angular upper muzzle pads giving heavy square predator snout tension
  const padMuzGeo = trackGeo(new THREE.SphereGeometry(0.054, 14, 12));
  for (const s of [-1, 1]) {
    const mp = bindMesh(new THREE.Mesh(padMuzGeo, creamMats.toon), creamMats);
    mp.scale.set(1.06, 0.72, 1.24);
    mp.position.set(s * 0.036, -0.066, 0.220);
    headPivot.add(mp);
  }

  // Sharp triangular-rounded predatory ears with layered inner tuft spikes & crisp white ocellus spots
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.046, -0.015);
  earShape.quadraticCurveTo(-0.050, 0.036, -0.008, 0.070);
  earShape.quadraticCurveTo(0.0, 0.076, 0.008, 0.070);
  earShape.quadraticCurveTo(0.050, 0.036, 0.046, -0.015);
  earShape.closePath();
  const earOutGeo = trackGeo(
    new THREE.ExtrudeGeometry(earShape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.010, bevelSize: 0.008, bevelSegments: 2 })
  );
  earOutGeo.center();
  const earInGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.054, 6));
  const earTuftGeo = trackGeo(new THREE.ConeGeometry(0.009, 0.034, 5));
  const spotGeo = trackGeo(new THREE.SphereGeometry(0.018, 10, 8));
  spotGeo.scale(1.0, 0.85, 0.28);
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(s * 0.112, 0.125, -0.048);
    ear.rotation.set(-0.34, s * 0.36, s * -0.44);
    headPivot.add(ear);

    const outer = bindMesh(new THREE.Mesh(earOutGeo, earBackMats.toon), earBackMats);
    ear.add(outer);

    const inner = bindMesh(new THREE.Mesh(earInGeo, earInnerMats.toon), earInnerMats);
    inner.scale.set(1.0, 1.0, 0.32);
    inner.position.set(s * -0.003, -0.006, 0.016);
    inner.rotation.z = s * -0.10;
    ear.add(inner);

    // Subtle delicate inner-ear cream fur spikes
    for (let ti = 0; ti < 2; ti++) {
      const et = bindMesh(new THREE.Mesh(earTuftGeo, creamMats.toon), creamMats);
      et.scale.set(0.7, 1.0, 0.45);
      et.position.set(s * -0.016, -0.008 + ti * 0.014, 0.020);
      et.rotation.z = s * -1.10;
      ear.add(et);
    }

    const backSpot = bindMesh(new THREE.Mesh(spotGeo, creamMats.toon), creamMats);
    backSpot.position.set(0, 0.004, -0.020);
    ear.add(backSpot);
  }

  // Broad angular terracotta/dark predator nose pad (NOT a cute round pink jellybean!)
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-0.032, 0.014);
  noseShape.quadraticCurveTo(0, 0.022, 0.032, 0.014);
  noseShape.lineTo(0.016, -0.014);
  noseShape.quadraticCurveTo(0, -0.024, -0.016, -0.014);
  noseShape.closePath();
  const noseGeo = trackGeo(
    new THREE.ExtrudeGeometry(noseShape, { depth: 0.020, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 })
  );
  noseGeo.center();
  const nose = bindMesh(new THREE.Mesh(noseGeo, noseMats.toon), noseMats);
  nose.position.set(0, -0.044, 0.278);
  nose.rotation.x = 0.22;
  headPivot.add(nose);
  // Dark fierce nostrils flanking nose base
  const nosGeo = trackGeo(new THREE.SphereGeometry(0.0085, 8, 6));
  for (const s of [-1, 1]) {
    const nt = new THREE.Mesh(nosGeo, pupilMat);
    nt.scale.set(1.3, 0.65, 0.6);
    nt.position.set(s * 0.018, -0.052, 0.290);
    headPivot.add(nt);
  }

  // Piercing fierce slanted amber predator eyes set PROUD & SHARP on the outer skull surface!
  const eyeR = 0.023;
  const socketGeo = trackGeo(new THREE.SphereGeometry(eyeR * 1.24, 14, 12));
  const irisGeo = trackGeo(new THREE.SphereGeometry(eyeR, 14, 12));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(eyeR * 0.56, 12, 10));
  const catchGeo = trackGeo(new THREE.SphereGeometry(eyeR * 0.16, 8, 8));
  const lidGeo = trackGeo(
    new THREE.SphereGeometry(eyeR * 1.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54)
  );
  const eyelids: THREE.Mesh[] = [];

  for (const s of [-1, 1]) {
    const eGrp = new THREE.Group();
    // Exact sampled outer skull surface (maxZ = 0.177 at x=±0.080, y=0.036) so eyes pierce straight out!
    eGrp.position.set(s * 0.080, 0.036, 0.180);
    eGrp.rotation.set(0.10, s * 0.44, s * 0.30);
    headPivot.add(eGrp);

    // Dark fierce jet-black tiger eye-socket eyeliner rim framing the glowing iris
    const sock = new THREE.Mesh(socketGeo, pupilMat);
    sock.scale.set(1.30, 0.80, 0.48);
    sock.position.set(0, 0, -0.004);
    eGrp.add(sock);

    const ir = new THREE.Mesh(irisGeo, irisMats.toon);
    ir.scale.set(1.12, 0.74, 0.60);
    ir.position.set(0, 0, 0.006);
    eGrp.add(ir);

    // Sharp vertical menacing feline slit pupil
    const pu = new THREE.Mesh(pupilGeo, pupilMat);
    pu.scale.set(0.42, 0.96, 0.55);
    pu.position.set(0, 0, eyeR * 0.70);
    eGrp.add(pu);

    const ca = new THREE.Mesh(catchGeo, catchMat);
    ca.position.set(s * 0.004, 0.005, eyeR * 0.86);
    eGrp.add(ca);

    // Sharp scowling upper eyelid matching forehead coat (tilted back when open so full amber glare reads!)
    const lid = bindMesh(new THREE.Mesh(lidGeo, browMat.toon), browMat);
    lid.scale.set(1.14, 0.85, 0.78);
    lid.rotation.x = -Math.PI * 0.42;
    eGrp.add(lid);
    eyelids.push(lid);
  }

  // Dual-row swept white whiskers (4 long muzzle + 2 arched fierce supraorbital brow whiskers per side!)
  for (const s of [-1, 1]) {
    for (let wi = 0; wi < 4; wi++) {
      const yOff = -0.060 - wi * 0.011;
      const wCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.068, yOff, 0.236),
        new THREE.Vector3(s * (0.165 + wi * 0.01), yOff - 0.012, 0.212),
        new THREE.Vector3(s * (0.268 - wi * 0.01), yOff - 0.036 - wi * 0.008, 0.156),
      ]);
      const wg = trackGeo(new THREE.TubeGeometry(wCurve, 6, 0.0024, 5, false));
      headPivot.add(new THREE.Mesh(wg, whiskerMat));
    }
    for (let bi = 0; bi < 2; bi++) {
      const bCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * (0.056 + bi * 0.018), 0.068, 0.172),
        new THREE.Vector3(s * (0.095 + bi * 0.022), 0.094, 0.145),
        new THREE.Vector3(s * (0.140 + bi * 0.020), 0.102, 0.105),
      ]);
      headPivot.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(bCurve, 5, 0.0019, 4, false)), whiskerMat));
    }
  }

  // Menacing dark upper lip snarl seam + full upper tooth row (canines + 4 incisors!)
  const lipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.078, -0.094, 0.195),
    new THREE.Vector3(-0.042, -0.092, 0.244),
    new THREE.Vector3(0.0, -0.088, 0.258),
    new THREE.Vector3(0.042, -0.092, 0.244),
    new THREE.Vector3(0.078, -0.094, 0.195),
  ]);
  headPivot.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(lipCurve, 12, 0.006, 6, false)), pupilMat));

  const fangGeo = trackGeo(new THREE.ConeGeometry(0.010, 0.048, 8));
  fangGeo.rotateX(Math.PI);
  const incisorGeo = trackGeo(new THREE.ConeGeometry(0.0045, 0.016, 6));
  incisorGeo.rotateX(Math.PI);
  for (const s of [-1, 1]) {
    const f = bindMesh(new THREE.Mesh(fangGeo, clawMats.toon), clawMats);
    f.position.set(s * 0.040, -0.106, 0.228);
    f.rotation.z = s * -0.08;
    headPivot.add(f);
  }
  [-0.022, -0.008, 0.008, 0.022].forEach((ix) => {
    const inc = bindMesh(new THREE.Mesh(incisorGeo, clawMats.toon), clawMats);
    inc.position.set(ix, -0.098, 0.246);
    headPivot.add(inc);
  });

  // Strong angular heavy lower jaw / chin with full tooth row (canines + incisors + rear premolars!)
  const lowerJaw = new THREE.Group();
  lowerJaw.name = 'TigerLowerJaw';
  lowerJaw.position.set(0, -0.096, 0.11);
  headPivot.add(lowerJaw);

  const jawGeo = trackGeo(new THREE.SphereGeometry(0.070, 16, 12));
  const jawMesh = bindMesh(new THREE.Mesh(jawGeo, creamMats.toon), creamMats);
  jawMesh.scale.set(0.98, 0.56, 1.56);
  jawMesh.position.set(0, -0.022, 0.062);
  lowerJaw.add(jawMesh);

  const mouthGeo = trackGeo(new THREE.SphereGeometry(0.056, 12, 10));
  const mouthIn = new THREE.Mesh(mouthGeo, mouthInnerMat);
  mouthIn.scale.set(0.88, 0.36, 1.28);
  mouthIn.position.set(0, 0.004, 0.058);
  lowerJaw.add(mouthIn);

  const tongueGeo = trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.scale.set(0.82, 0.26, 1.50);
  tongue.position.set(0, 0.010, 0.088);
  lowerJaw.add(tongue);

  const lFangGeo = trackGeo(new THREE.ConeGeometry(0.0085, 0.034, 8));
  const lIncGeo = trackGeo(new THREE.ConeGeometry(0.004, 0.014, 6));
  const molarGeo = trackGeo(new THREE.ConeGeometry(0.006, 0.016, 5));
  for (const s of [-1, 1]) {
    const lf = bindMesh(new THREE.Mesh(lFangGeo, clawMats.toon), clawMats);
    lf.position.set(s * 0.032, 0.018, 0.115);
    lowerJaw.add(lf);
    for (let mi = 0; mi < 2; mi++) {
      const ml = bindMesh(new THREE.Mesh(molarGeo, clawMats.toon), clawMats);
      ml.position.set(s * 0.034, 0.012, 0.072 - mi * 0.022);
      lowerJaw.add(ml);
    }
  }
  [-0.018, -0.006, 0.006, 0.018].forEach((ix) => {
    const li = bindMesh(new THREE.Mesh(lIncGeo, clawMats.toon), clawMats);
    li.position.set(ix, 0.012, 0.125);
    lowerJaw.add(li);
  });

  // --- Stylized Flat-Vector Jungle Clearing Diorama (Toggleable) ---
  const jungleGroup = new THREE.Group();
  jungleGroup.name = 'JungleClearing';
  root.add(jungleGroup);

  const makeToon = (hex: string) =>
    trackMat(new THREE.MeshToonMaterial({ color: hex, gradientMap }));

  const lawnOuter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.8, 4.1, 0.18, 40)),
    makeToon('#699B58')
  );
  lawnOuter.position.y = -0.09;
  lawnOuter.receiveShadow = true;
  jungleGroup.add(lawnOuter);

  const earthCenter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.95, 2.15, 0.06, 32)),
    makeToon('#C4A77D')
  );
  earthCenter.position.y = -0.022;
  earthCenter.receiveShadow = true;
  jungleGroup.add(earthCenter);

  const rockMatA = makeToon('#9EA09B');
  const rockMatB = makeToon('#B7B3A8');
  const mossMat = makeToon('#5E8B4B');
  const rockDefs = [
    { x: -1.85, z: -1.35, sx: 1.05, sy: 0.48, sz: 0.85, r: 0.4 },
    { x: -1.25, z: -1.78, sx: 0.72, sy: 0.34, sz: 0.62, r: 1.1 },
    { x: 1.92, z: -1.22, sx: 0.82, sy: 0.36, sz: 0.72, r: 0.7 },
  ];
  rockDefs.forEach((rd, idx) => {
    const rk = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.65, 1)),
      idx % 2 === 0 ? rockMatA : rockMatB
    );
    rk.scale.set(rd.sx, rd.sy, rd.sz);
    rk.position.set(rd.x, rd.sy * 0.28, rd.z);
    rk.rotation.y = rd.r;
    rk.receiveShadow = true;
    rk.castShadow = true;
    jungleGroup.add(rk);

    // Subtle flat moss cap hugging top of boulders
    const moss = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 10, 6)), mossMat);
    moss.scale.set(rd.sx * 1.1, 0.18, rd.sz * 1.05);
    moss.position.set(rd.x, rd.sy * 0.66, rd.z);
    jungleGroup.add(moss);
  });

  // Scattered small flat-vector river pebbles around dirt path edge
  const pebRng = seededRandom(9281);
  const pebGeo = trackGeo(new THREE.DodecahedronGeometry(0.085, 0));
  for (let pi = 0; pi < 14; pi++) {
    const a = pebRng() * Math.PI * 2;
    const rad = 1.15 + pebRng() * 1.05;
    const pb = new THREE.Mesh(pebGeo, pi % 2 === 0 ? rockMatA : rockMatB);
    pb.scale.set(0.9 + pebRng() * 0.6, 0.45, 0.8 + pebRng() * 0.5);
    pb.position.set(Math.cos(a) * rad, 0.015, Math.sin(a) * rad);
    pb.rotation.y = pebRng() * Math.PI;
    jungleGroup.add(pb);
  }

  const bambooMat = makeToon('#558C4B');
  const nodeMat = makeToon('#92B76E');
  const leafMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#4B8643', gradientMap, side: THREE.DoubleSide })
  );
  const dryLeafMat = makeToon('#C99A4E');
  const leafGeo = trackGeo(new THREE.PlaneGeometry(0.16, 0.65, 1, 3));
  leafGeo.translate(0, 0.32, 0);
  const nodeGeo = trackGeo(new THREE.TorusGeometry(0.062, 0.011, 6, 12));
  nodeGeo.rotateX(Math.PI / 2);
  const bambooPos = [
    { x: -2.4, z: -1.8, h: 3.1, lean: 0.06 },
    { x: -2.1, z: -2.1, h: 2.5, lean: -0.05 },
    { x: 2.2, z: -1.9, h: 3.3, lean: -0.07 },
    { x: 2.55, z: -1.55, h: 2.6, lean: 0.05 },
    { x: 1.85, z: -2.2, h: 2.8, lean: 0.04 },
  ];
  const foliageLeaves: Array<{ mesh: THREE.Mesh; phase: number; baseZ: number }> = [];
  bambooPos.forEach((bp, idx) => {
    const stalk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.052, 0.068, bp.h, 8)),
      bambooMat
    );
    stalk.position.set(bp.x, bp.h * 0.5, bp.z);
    stalk.rotation.z = bp.lean;
    stalk.castShadow = true;
    jungleGroup.add(stalk);

    // Crisp segmented bamboo nodes up every stalk
    for (let ni = 1; ni <= 5; ni++) {
      const ny = (ni / 6) * bp.h;
      const nd = new THREE.Mesh(nodeGeo, nodeMat);
      nd.position.set(bp.x - Math.sin(bp.lean) * (ny - bp.h * 0.5), ny, bp.z);
      jungleGroup.add(nd);
    }

    for (let li = 0; li < 4; li++) {
      const lf = new THREE.Mesh(leafGeo, leafMat);
      lf.position.set(bp.x, bp.h * (0.45 + li * 0.16), bp.z);
      lf.rotation.y = li * 1.65 + idx * 0.7;
      lf.rotation.z = 0.78 + (li % 2) * 0.25;
      jungleGroup.add(lf);
      foliageLeaves.push({ mesh: lf, phase: idx * 0.8 + li, baseZ: lf.rotation.z });
    }
  });

  // Scattered fallen dry bamboo leaves on the clearing dirt
  const dlGeo = trackGeo(new THREE.PlaneGeometry(0.075, 0.22));
  dlGeo.rotateX(-Math.PI / 2);
  for (let di = 0; di < 16; di++) {
    const a = pebRng() * Math.PI * 2;
    const rad = 0.85 + pebRng() * 1.65;
    const dl = new THREE.Mesh(dlGeo, dryLeafMat);
    dl.position.set(Math.cos(a) * rad, 0.012, Math.sin(a) * rad);
    dl.rotation.y = pebRng() * Math.PI * 2;
    jungleGroup.add(dl);
  }

  const tuftMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#78A852', gradientMap, side: THREE.DoubleSide })
  );
  const goldGrassMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#BA9B4D', gradientMap, side: THREE.DoubleSide })
  );
  const gRng = seededRandom(2041);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + gRng() * 0.25;
    const rad = 1.65 + gRng() * 1.65;
    const isTall = i % 3 === 0;
    const tuft = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(isTall ? 0.060 : 0.075, (isTall ? 0.62 : 0.34) + gRng() * 0.28, 5)),
      isTall ? goldGrassMat : tuftMat
    );
    tuft.position.set(Math.cos(a) * rad, isTall ? 0.28 : 0.14, Math.sin(a) * rad);
    tuft.rotation.z = (gRng() - 0.5) * 0.28;
    jungleGroup.add(tuft);
    foliageLeaves.push({ mesh: tuft, phase: i * 0.5, baseZ: tuft.rotation.z });
  }

  // Soft ground contact shadow when jungle floor is hidden
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sg = sCtx.createRadialGradient(64, 64, 8, 64, 64, 58);
  sg.addColorStop(0, 'rgba(15,23,42,0.34)');
  sg.addColorStop(1, 'rgba(15,23,42,0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 128, 128);
  const shadowTex = trackTex(new THREE.CanvasTexture(shadowCanvas));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.45 })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.75, 2.35)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.008, 0.08);
  root.add(contactShadow);

  const applyPaletteAndMode = () => {
    const pal = TIGER_PALETTES[currentConfig.fur];
    const tex = getTextures(currentConfig.fur);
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
    torsoMats.toon.needsUpdate = true;
    torsoMats.pbr.needsUpdate = true;
    legLMats.toon.needsUpdate = true;
    legLMats.pbr.needsUpdate = true;
    legRMats.toon.needsUpdate = true;
    legRMats.pbr.needsUpdate = true;
    tailMats.toon.needsUpdate = true;
    tailMats.pbr.needsUpdate = true;
    headMats.toon.needsUpdate = true;
    headMats.pbr.needsUpdate = true;

    creamMats.toon.color.set(pal.cream);
    creamMats.pbr.color.set(pal.cream);
    baseMats.toon.color.set(pal.base);
    baseMats.pbr.color.set(pal.base);
    earBackMats.toon.color.set(pal.stripe);
    earBackMats.pbr.color.set(pal.stripe);
    earInnerMats.toon.color.set(pal.earInner);
    earInnerMats.pbr.color.set(pal.earInner);
    noseMats.toon.color.set(pal.nose);
    noseMats.pbr.color.set(pal.nose);
    irisMats.toon.color.set(pal.eyeIris);
    irisMats.pbr.color.set(pal.eyeIris);
    clawMats.toon.color.set(pal.claw);
    clawMats.pbr.color.set(pal.claw);
    padMats.toon.color.set(pal.pawPad);
    padMats.pbr.color.set(pal.pawPad);
    browMat.toon.color.set(pal.browShade);
    browMat.pbr.color.set(pal.browShade);
    mouthInnerMat.color.set(pal.mouthInner);
    tongueMat.color.set(pal.tongue);

    const usePbr = exportPBR || currentConfig.shadingMode === 'clay';
    const showOut = !exportPBR && currentConfig.showOutline;
    jungleGroup.visible = currentConfig.showJungle;
    for (const b of matBindings) {
      b.mesh.material = usePbr ? b.pbr : b.toon;
    }
    for (const o of outlineMeshes) {
      o.visible = showOut;
    }
  };

  const resetPose = () => {
    bodyPivot.position.set(0, BASE_Y, 0);
    bodyPivot.rotation.set(0, 0, 0);
    hipsBone.rotation.set(0, 0, 0);
    midSpineBone.rotation.set(0, 0, 0);
    chestBone.rotation.set(0, 0, 0);
    neckBone.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    lowerJaw.rotation.set(0, 0, 0);
    [frontL, frontR, backL, backR].forEach((l) => {
      l.upper.rotation.set(0, 0, 0);
      l.lower.rotation.set(0, 0, 0);
      l.paw.rotation.set(0, 0, 0);
    });
    t0.rotation.set(0, 0, 0);
    t1.rotation.set(0, 0, 0);
    t2.rotation.set(0, 0, 0);
    t3.rotation.set(0, 0, 0);
  };

  const update = (elapsedSec: number, _dt: number) => {
    const t = elapsedSec * currentConfig.speed;
    const anim: TigerAnimationId = currentConfig.animation;
    resetPose();

    const blinkCycle = elapsedSec % 4.2;
    let blinkAmt = 0;
    if (blinkCycle > 3.95 && blinkCycle < 4.18) {
      blinkAmt = Math.sin(((blinkCycle - 3.95) / 0.23) * Math.PI);
    }

    if (anim === 'idle') {
      const b = Math.sin(t * 2.0);
      bodyPivot.position.y = BASE_Y + b * 0.008;
      chestBone.rotation.x = -b * 0.015;
      neckBone.rotation.y = Math.sin(t * 0.72) * 0.08;
      headPivot.rotation.y = Math.sin(t * 0.55) * 0.07;
      headPivot.rotation.x = Math.sin(t * 1.1) * 0.025;
      lowerJaw.rotation.x = Math.max(0, Math.sin(t * 1.3)) * 0.015;
      const sway = Math.sin(t * 1.75);
      t0.rotation.y = sway * 0.14;
      t1.rotation.y = Math.sin(t * 1.75 - 0.7) * 0.19;
      t2.rotation.y = Math.sin(t * 1.75 - 1.4) * 0.22;
      t3.rotation.y = Math.sin(t * 1.75 - 2.1) * 0.18;
    } else if (anim === 'prowl') {
      const p = t * 3.0;
      bodyPivot.position.y = BASE_Y + 0.01 + Math.abs(Math.sin(p)) * 0.018;
      bodyPivot.rotation.x = 0.03;
      neckBone.rotation.x = 0.18;
      headPivot.rotation.x = -0.16;
      const g = Math.sin(p);
      frontL.upper.rotation.x = g * 0.34 - 0.18;
      frontL.lower.rotation.x = 0.32 + Math.max(0, -g) * 0.30;
      backR.upper.rotation.x = g * 0.32 - 0.24;
      backR.lower.rotation.x = 0.36 + Math.max(0, g) * 0.28;
      frontR.upper.rotation.x = -g * 0.34 - 0.18;
      frontR.lower.rotation.x = 0.32 + Math.max(0, g) * 0.30;
      backL.upper.rotation.x = -g * 0.32 - 0.24;
      backL.lower.rotation.x = 0.36 + Math.max(0, -g) * 0.28;
      midSpineBone.rotation.y = g * 0.06;
      t0.rotation.set(0.16, Math.sin(p * 0.8) * 0.20, 0);
      t1.rotation.y = Math.sin(p * 0.8 - 0.8) * 0.24;
      t2.rotation.y = Math.sin(p * 0.8 - 1.5) * 0.26;
    } else if (anim === 'walk') {
      const p = t * 4.2;
      const g = Math.sin(p);
      bodyPivot.position.y = BASE_Y + Math.abs(Math.sin(p)) * 0.026;
      frontL.upper.rotation.x = g * 0.38;
      frontL.lower.rotation.x = Math.max(0, -g) * 0.34;
      backR.upper.rotation.x = g * 0.36;
      backR.lower.rotation.x = Math.max(0, g) * 0.30;
      frontR.upper.rotation.x = -g * 0.38;
      frontR.lower.rotation.x = Math.max(0, g) * 0.34;
      backL.upper.rotation.x = -g * 0.36;
      backL.lower.rotation.x = Math.max(0, -g) * 0.30;
      midSpineBone.rotation.y = g * 0.05;
      neckBone.rotation.x = Math.cos(p) * 0.04;
      t0.rotation.set(0.06, Math.sin(p - 0.4) * 0.16, 0);
      t1.rotation.y = Math.sin(p - 1.1) * 0.20;
      t2.rotation.y = Math.sin(p - 1.8) * 0.20;
    } else if (anim === 'run') {
      const p = t * 8.2;
      const bound = Math.sin(p);
      bodyPivot.position.y = BASE_Y + 0.04 + Math.max(0, bound) * 0.20;
      midSpineBone.rotation.x = Math.cos(p) * 0.19;
      hipsBone.rotation.x = -Math.cos(p) * 0.12;
      frontL.upper.rotation.x = bound * 0.72 - 0.16;
      frontR.upper.rotation.x = Math.sin(p + 0.32) * 0.72 - 0.16;
      frontL.lower.rotation.x = Math.max(0, -bound) * 0.58;
      frontR.lower.rotation.x = Math.max(0, -Math.sin(p + 0.32)) * 0.58;
      backL.upper.rotation.x = -bound * 0.68;
      backR.upper.rotation.x = -Math.sin(p + 0.32) * 0.68;
      backL.lower.rotation.x = Math.max(0, bound) * 0.45;
      backR.lower.rotation.x = Math.max(0, Math.sin(p + 0.32)) * 0.45;
      neckBone.rotation.x = 0.12;
      headPivot.rotation.x = -0.10;
      t0.rotation.set(0.28, Math.sin(p * 0.7) * 0.14, 0);
      t1.rotation.y = Math.sin(p * 0.7 - 0.7) * 0.18;
      t2.rotation.y = Math.sin(p * 0.7 - 1.4) * 0.20;
    } else if (anim === 'pounce') {
      const u = ((t / 2.4) % 1 + 1) % 1;
      if (u < 0.35) {
        const s = u / 0.35;
        bodyPivot.position.y = BASE_Y - s * 0.03;
        bodyPivot.rotation.x = -0.06 * s;
        hipsBone.rotation.y = Math.sin(u * 40) * 0.06 * s;
        neckBone.rotation.x = 0.20 * s;
        headPivot.rotation.x = -0.20 * s;
        frontL.upper.rotation.x = -0.52 * s;
        frontR.upper.rotation.x = -0.52 * s;
        frontL.lower.rotation.x = 0.72 * s;
        frontR.lower.rotation.x = 0.72 * s;
        backL.upper.rotation.x = -0.62 * s;
        backR.upper.rotation.x = -0.62 * s;
        backL.lower.rotation.x = 0.85 * s;
        backR.lower.rotation.x = 0.85 * s;
      } else if (u < 0.75) {
        const s = (u - 0.35) / 0.40;
        const arcY = 4 * 0.88 * s * (1 - s);
        bodyPivot.position.set(0, BASE_Y - 0.08 + arcY, Math.sin((s - 0.5) * Math.PI) * 0.62);
        bodyPivot.rotation.x = -0.56 * (1 - 2 * s);
        frontL.upper.rotation.x = -0.88;
        frontR.upper.rotation.x = -0.88;
        backL.upper.rotation.x = 0.68;
        backR.upper.rotation.x = 0.68;
        lowerJaw.rotation.x = 0.42;
        t0.rotation.x = 0.28;
      } else {
        const s = (u - 0.75) / 0.25;
        const e = smoothstep01(s);
        bodyPivot.position.set(0, THREE.MathUtils.lerp(BASE_Y - 0.08, BASE_Y, e), THREE.MathUtils.lerp(0.62, 0, e));
        frontL.upper.rotation.x = THREE.MathUtils.lerp(-0.32, 0, e);
        frontR.upper.rotation.x = THREE.MathUtils.lerp(-0.32, 0, e);
      }
    } else if (anim === 'roar') {
      const r = smoothstep01(Math.sin(t * 2.4) * 0.5 + 0.5);
      bodyPivot.position.y = BASE_Y + r * 0.04;
      bodyPivot.rotation.x = -0.10 * r;
      neckBone.rotation.x = -0.22 * r;
      headPivot.rotation.x = -0.14 * r;
      headPivot.rotation.y = Math.sin(t * 3.8) * 0.08 * r;
      lowerJaw.rotation.x = 0.18 + 0.54 * r;
      blinkAmt = Math.max(blinkAmt, 0.28 * r);
      frontL.upper.rotation.x = -0.14 * r;
      frontR.upper.rotation.x = -0.14 * r;
      t0.rotation.set(-0.22, Math.sin(t * 5.2) * 0.28, 0);
      t1.rotation.y = Math.sin(t * 5.2 - 0.7) * 0.30;
      t2.rotation.y = Math.sin(t * 5.2 - 1.4) * 0.30;
    } else if (anim === 'sit') {
      bodyPivot.position.y = BASE_Y - 0.09;
      bodyPivot.rotation.x = -0.34;
      frontL.upper.rotation.x = 0.34;
      frontR.upper.rotation.x = 0.34;
      backL.upper.rotation.x = -1.18;
      backR.upper.rotation.x = -1.18;
      backL.lower.rotation.x = 1.48;
      backR.lower.rotation.x = 1.48;
      neckBone.rotation.x = 0.30;
      headPivot.rotation.y = Math.sin(t * 0.9) * 0.18;
      t0.rotation.set(0.32, 0.42, 0);
      t1.rotation.y = 0.48 + Math.sin(t * 1.8) * 0.12;
      t2.rotation.y = 0.42;
    } else if (anim === 'lie-down') {
      bodyPivot.position.y = BASE_Y - 0.30;
      frontL.upper.rotation.x = -1.52;
      frontR.upper.rotation.x = -1.52;
      frontL.lower.rotation.x = 0.02;
      frontR.lower.rotation.x = 0.02;
      backL.upper.rotation.x = -1.56;
      backR.upper.rotation.x = -1.56;
      backL.lower.rotation.x = 1.62;
      backR.lower.rotation.x = 1.62;
      backL.paw.rotation.x = -0.2;
      backR.paw.rotation.x = -0.2;
      neckBone.rotation.x = 0.14;
      headPivot.rotation.x = 0.06 + Math.sin(t * 1.2) * 0.025;
      blinkAmt = Math.max(blinkAmt, 0.42);
      t0.rotation.set(0.24, 0.28, 0);
      t1.rotation.y = Math.sin(t * 1.4) * 0.28;
      t2.rotation.y = Math.sin(t * 1.4 - 0.8) * 0.30;
    } else if (anim === 'stretch') {
      const s = 0.5 + 0.5 * Math.sin(t * 1.85);
      bodyPivot.position.y = BASE_Y - s * 0.11;
      bodyPivot.rotation.x = s * 0.28;
      midSpineBone.rotation.x = -s * 0.20;
      frontL.upper.rotation.x = -s * 1.15;
      frontR.upper.rotation.x = -s * 1.15;
      frontL.lower.rotation.x = s * 0.28;
      frontR.lower.rotation.x = s * 0.28;
      backL.upper.rotation.x = -s * 0.22;
      backR.upper.rotation.x = -s * 0.22;
      neckBone.rotation.x = -s * 0.32;
      t0.rotation.x = -0.35;
    } else if (anim === 'yawn') {
      const y = smoothstep01(Math.sin(t * 1.95) * 0.5 + 0.5);
      bodyPivot.position.y = BASE_Y + Math.sin(t * 1.95) * 0.012;
      neckBone.rotation.x = -0.14 * y;
      headPivot.rotation.x = -0.18 * y;
      lowerJaw.rotation.x = y * 0.62;
      tongue.position.z = 0.088 + y * 0.024;
      blinkAmt = Math.max(blinkAmt, y * 0.72);
      t0.rotation.y = Math.sin(t * 1.3) * 0.16;
    }

    const lidRot = THREE.MathUtils.lerp(-Math.PI * 0.40, 0.08, blinkAmt);
    eyelids.forEach((lid) => {
      lid.rotation.x = lidRot;
    });

    if (jungleGroup.visible) {
      foliageLeaves.forEach((fl) => {
        fl.mesh.rotation.z = fl.baseZ + Math.sin(elapsedSec * 1.35 + fl.phase) * 0.075;
      });
    }
  };

  applyPaletteAndMode();
  update(0, 0.016);

  return {
    root,
    applyConfig: (cfg: TigerConfig) => {
      currentConfig = { ...cfg };
      applyPaletteAndMode();
    },
    update,
    setExportPBRMode: (enabled: boolean) => {
      exportPBR = enabled;
      applyPaletteAndMode();
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
