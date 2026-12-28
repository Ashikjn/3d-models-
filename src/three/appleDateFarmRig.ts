import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  APPLE_DATE_WEATHER_OPTIONS,
  type AppleDateEnvId,
  type AppleDateFarmConfig,
  type AppleDateFocusId,
  type AppleDateWeatherId,
} from '../types/studio';

// ============================================================================
// Deterministic seeded PRNG for reproducible natural variation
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

// Narrower gentle winding S-curve for the thin rural dirt road (kacha rasta)
function roadCenterX(z: number): number {
  return Math.sin(z * 0.048 + 0.2) * 1.15;
}

// ============================================================================
// Resource Registry for Clean Disposal
// ============================================================================
interface FarmRegistry {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

function makeMat(
  reg: FarmRegistry,
  color: string | number,
  opts: {
    roughness?: number;
    metalness?: number;
    map?: THREE.Texture | null;
    emissive?: string | number;
    emissiveIntensity?: number;
    side?: THREE.Side;
    vertexColors?: boolean;
    transparent?: boolean;
    opacity?: number;
    polygonOffset?: boolean;
  } = {}
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.map || opts.vertexColors ? 0xffffff : color,
    map: opts.map ?? null,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.05,
    vertexColors: opts.vertexColors ?? false,
    emissive:
      opts.emissive !== undefined
        ? new THREE.Color(opts.emissive)
        : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    polygonOffset: opts.polygonOffset ?? false,
    polygonOffsetFactor: opts.polygonOffset ? -1 : 0,
    polygonOffsetUnits: opts.polygonOffset ? -1 : 0,
  });
  reg.materials.push(mat);
  return mat;
}

function addMesh(
  reg: FarmRegistry,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
  trackGeo = true
): THREE.Mesh {
  if (trackGeo) reg.geometries.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

function prepNonIndexed(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

function colorizeGeo(
  src: THREE.BufferGeometry,
  hex: string | number
): THREE.BufferGeometry {
  const g = prepNonIndexed(src);
  const count = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function safeMerge(parts: THREE.BufferGeometry[], disposeInputs = true): THREE.BufferGeometry {
  const normalized = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    return g;
  });
  const merged = mergeGeometries(normalized, false)!;
  if (disposeInputs) {
    parts.forEach((p, idx) => {
      if (normalized[idx] !== p) normalized[idx].dispose();
      p.dispose();
    });
  }
  return merged;
}

// ============================================================================
// Procedural Matte Textures (Headless-safe for npx tsx verification!)
// ============================================================================
function createTilledSoilTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#7F5539';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 10; i++) {
    const x = i * 51.2;
    const g = ctx.createLinearGradient(x, 0, x + 51.2, 0);
    g.addColorStop(0.0, 'rgba(66, 38, 20, 0.38)');
    g.addColorStop(0.5, 'rgba(182, 130, 88, 0.25)');
    g.addColorStop(1.0, 'rgba(66, 38, 20, 0.38)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 51.2, 512);
  }
  const rng = mulberry32(411);
  for (let i = 0; i < 280; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(196, 146, 102, 0.22)' : 'rgba(64, 38, 20, 0.24)';
    ctx.beginPath();
    ctx.ellipse(rng() * 512, rng() * 512, 3 + rng() * 9, 2 + rng() * 5, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 9);
  return tex;
}

function createDirtRoadTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#C9A276';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = 'rgba(138, 98, 60, 0.34)';
  ctx.fillRect(42, 0, 40, 512);
  ctx.fillRect(174, 0, 40, 512);
  ctx.fillStyle = 'rgba(115, 168, 54, 0.24)';
  ctx.fillRect(114, 0, 28, 512);
  ctx.fillStyle = 'rgba(104, 152, 48, 0.36)';
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(238, 0, 18, 512);

  const rng = mulberry32(505);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(222, 188, 144, 0.25)' : 'rgba(128, 90, 56, 0.22)';
    ctx.beginPath();
    ctx.ellipse(rng() * 256, rng() * 512, 2 + rng() * 6, 3 + rng() * 7, rng() * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 12);
  return tex;
}

function createPavedRoadTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Matte rural asphalt road (paka rasta) with warm dust shoulders
  ctx.fillStyle = '#565D66';
  ctx.fillRect(0, 0, 512, 256);
  // Subtle sandy shoulders along top/bottom road edges
  ctx.fillStyle = '#B89B72';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 234, 512, 22);
  // Crisp white shoulder edge lines
  ctx.fillStyle = 'rgba(244, 244, 240, 0.72)';
  ctx.fillRect(0, 28, 512, 5);
  ctx.fillRect(0, 223, 512, 5);
  // Dashed white center divider line
  ctx.fillStyle = 'rgba(248, 248, 242, 0.85)';
  for (let x = 20; x < 512; x += 96) {
    ctx.fillRect(x, 123, 52, 10);
  }
  // Subtle aggregate grain
  const rng = mulberry32(607);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(20,24,30,0.10)';
    ctx.fillRect(rng() * 512, 28 + rng() * 200, 3 + rng() * 6, 2 + rng() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(16, 1);
  return tex;
}

function createCorrugatedTinTexture(baseHex: string, rustHex: string, seed: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 4, 256);
    ctx.fillStyle = 'rgba(30,36,48,0.18)';
    ctx.fillRect(x + 6, 0, 4, 256);
  }
  ctx.fillStyle = 'rgba(30,36,48,0.16)';
  ctx.fillRect(0, 126, 256, 4);
  const rng = mulberry32(seed);
  ctx.fillStyle = rustHex;
  for (let i = 0; i < 18; i++) {
    ctx.globalAlpha = 0.14 + rng() * 0.22;
    ctx.beginPath();
    ctx.ellipse(rng() * 256, rng() * 256, 12 + rng() * 26, 8 + rng() * 18, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createThatchTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#D4B06A';
  ctx.fillRect(0, 0, 256, 256);
  const rng = mulberry32(812);
  for (let y = 0; y < 256; y += 36) {
    ctx.fillStyle = 'rgba(130, 96, 44, 0.22)';
    ctx.fillRect(0, y + 30, 256, 6);
  }
  for (let i = 0; i < 420; i++) {
    ctx.strokeStyle = rng() > 0.45 ? 'rgba(244, 218, 152, 0.55)' : 'rgba(164, 124, 58, 0.45)';
    ctx.lineWidth = 2;
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 8, y + 18 + rng() * 18);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function createLungiTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#2A5D8F';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(29, 158, 134, 0.78)';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i, 256, 20);
    ctx.fillRect(i, 0, 20, 256);
  }
  ctx.fillStyle = '#F8F9FA';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i + 40, 256, 6);
    ctx.fillRect(i + 40, 0, 6, 256);
  }
  ctx.fillStyle = '#1D3557';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i + 54, 256, 8);
    ctx.fillRect(i + 54, 0, 8, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.0, 1.4);
  return tex;
}

function createGamchaTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#E63946';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#FFF9E8';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i + 10, 256, 14);
    ctx.fillRect(i + 10, 0, 14, 256);
  }
  ctx.fillStyle = '#3B8E4D';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i + 44, 256, 8);
    ctx.fillRect(i + 44, 0, 8, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.2, 2.6);
  return tex;
}

function createMeadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#73B834';
  ctx.fillRect(0, 0, 512, 512);
  const rng = mulberry32(991);
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = rng() > 0.45 ? 'rgba(138, 201, 38, 0.34)' : 'rgba(85, 166, 48, 0.28)';
    const w = 64 + rng() * 140;
    const h = 48 + rng() * 120;
    ctx.fillRect(rng() * 512 - w * 0.5, rng() * 512 - h * 0.5, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 26);
  return tex;
}

function createDateBarkTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#734B2D';
  ctx.fillRect(0, 0, 256, 512);
  // Thick overlapping diamond armored bark scales matching reference photo!
  for (let y = 0; y < 512; y += 22) {
    ctx.fillStyle = y % 44 === 0 ? '#5B381E' : '#8A5B36';
    ctx.fillRect(0, y, 256, 10);
    const offset = (y / 22) % 2 === 0 ? 0 : 18;
    for (let x = -18; x < 274; x += 36) {
      ctx.fillStyle = '#9D6C43';
      ctx.beginPath();
      ctx.moveTo(x + offset, y + 2);
      ctx.lineTo(x + offset + 16, y + 12);
      ctx.lineTo(x + offset, y + 20);
      ctx.lineTo(x + offset - 16, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(42, 24, 12, 0.55)';
      ctx.fillRect(x + offset - 12, y + 19, 24, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3.5);
  return tex;
}

function createAppleBarkTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#6A4C38';
  ctx.fillRect(0, 0, 256, 256);
  const rng = mulberry32(319);
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = rng() > 0.45 ? 'rgba(66, 44, 30, 0.48)' : 'rgba(136, 104, 78, 0.30)';
    ctx.fillRect(rng() * 256, rng() * 256, 3 + rng() * 8, 22 + rng() * 58);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

// ============================================================================
// Bright Gradient Sky Dome + Crisp Sun Disc
// ============================================================================
function createBrightSkyDome(weather: AppleDateWeatherId): {
  mesh: THREE.Mesh;
  sunDisc: THREE.Mesh;
  uniforms: {
    uTop: { value: THREE.Color };
    uMid: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
  };
  dispose: () => void;
} {
  const w =
    APPLE_DATE_WEATHER_OPTIONS.find((x) => x.id === weather) ??
    APPLE_DATE_WEATHER_OPTIONS[0];
  const uniforms = {
    uTop: { value: new THREE.Color(w.skyTopHex) },
    uMid: { value: new THREE.Color(w.skyMidHex) },
    uHorizon: { value: new THREE.Color(w.skyHorizonHex) },
  };
  const geo = new THREE.SphereGeometry(320, 36, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 1.15 + 0.06, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.24, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'AppleDate_SkyDome';

  const sunGeo = new THREE.SphereGeometry(10.2, 24, 18);
  const sunMat = new THREE.MeshBasicMaterial({ color: '#FFF3B0', fog: false });
  const sunDisc = new THREE.Mesh(sunGeo, sunMat);
  sunDisc.name = 'AppleDate_SunDisc';
  sunDisc.position.set(-78, 92, -205);

  return {
    mesh,
    sunDisc,
    uniforms,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      sunGeo.dispose();
      sunMat.dispose();
    },
  };
}

// ============================================================================
// High-Detail Fruit & Leaf Card Geometries (Matching Reference Photos!)
// ============================================================================
function buildAppleBodyGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.002, -0.095),
    new THREE.Vector2(0.042, -0.118),
    new THREE.Vector2(0.088, -0.102),
    new THREE.Vector2(0.118, -0.055),
    new THREE.Vector2(0.130, 0.012),
    new THREE.Vector2(0.126, 0.072),
    new THREE.Vector2(0.098, 0.115),
    new THREE.Vector2(0.052, 0.122),
    new THREE.Vector2(0.022, 0.098),
    new THREE.Vector2(0.002, 0.086),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  const pos = geo.attributes.position;
  const colTop = new THREE.Color('#E63946');
  const colSide = new THREE.Color('#F24D55');
  const colBlush = new THREE.Color('#FF9F68');
  const colBottom = new THREE.Color('#C82838');
  const tmp = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const yn = THREE.MathUtils.clamp((y + 0.12) / 0.24, 0, 1);
    tmp.lerpColors(colBottom, colTop, yn);
    if (x > 0.03 && z > 0.02 && yn > 0.25 && yn < 0.85) {
      tmp.lerp(colBlush, 0.26);
    } else if (yn > 0.4 && yn < 0.8) {
      tmp.lerp(colSide, 0.22);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildDateFruitGeo(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.002, -0.095),
    new THREE.Vector2(0.030, -0.084),
    new THREE.Vector2(0.048, -0.045),
    new THREE.Vector2(0.052, 0.0),
    new THREE.Vector2(0.048, 0.048),
    new THREE.Vector2(0.032, 0.084),
    new THREE.Vector2(0.002, 0.096),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

function buildLeafGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.055, 0.042, 0.032, 0.125);
  s.quadraticCurveTo(0, 0.165, -0.032, 0.125);
  s.quadraticCurveTo(-0.055, 0.042, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.008,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.translate(0, 0, -0.004);
  g.computeVertexNormals();
  return g;
}

// Sharp slender V-folded palm leaflet blade (4 triangles — razor crisp & fast!)
function buildSharpLeafletGeo(len = 0.88, halfWidth = 0.055, fold = 0.024): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const verts = new Float32Array([
    // Left half ridge -> outer edge -> tip
    0, 0, 0,           -halfWidth, len * 0.42, -fold,  0, len, -0.10,
    0, 0, 0,            0, len, -0.10,                  0, len * 0.42, fold,
    // Right half ridge -> outer edge -> tip
    0, 0, 0,            0, len * 0.42, fold,            0, len, -0.10,
    0, 0, 0,            0, len, -0.10,                  halfWidth, len * 0.42, -fold,
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

// Detailed Feathery Pinnate Date Palm Frond matching image_ed83490b.png!
function buildFeatheryPalmFrondGeo(
  length = 3.45,
  archHeight = 0.78,
  dropTip = -0.68,
  pairs = 20,
  leafletLen = 0.92
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(length * 0.32, archHeight, 0),
    new THREE.Vector3(length * 0.68, archHeight * 0.65, 0),
    new THREE.Vector3(length, dropTip, 0),
  ]);
  // Tapered curved central rachis
  const spineGeo = new THREE.TubeGeometry(spineCurve, 12, 0.036, 5, false);
  parts.push(spineGeo);

  const bladeBase = buildSharpLeafletGeo(leafletLen, 0.052, 0.022);
  for (let l = 1; l <= pairs; l++) {
    const u = 0.08 + (l / (pairs + 1)) * 0.88;
    const pt = spineCurve.getPointAt(u);
    const tangent = spineCurve.getTangentAt(u);
    const pitch = Math.atan2(tangent.y, tangent.x);
    const sc = 0.56 + Math.sin(u * Math.PI) * 0.64;
    for (const side of [-1, 1] as const) {
      const b = bladeBase.clone();
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(side * (1.12 + u * 0.14), side * 0.42, pitch - 1.15 - u * 0.35, 'XYZ')
      );
      b.applyMatrix4(
        new THREE.Matrix4().compose(pt, q, new THREE.Vector3(sc * 0.92, sc, 1.0))
      );
      parts.push(b);
    }
  }
  bladeBase.dispose();
  return safeMerge(parts, true);
}

// Compact crisp leaf-sprig cluster for open airy apple tree canopies (image_a0ce7c13.png!)
function buildLeafSprigGeo(seed: number, greens: [string, string, string]): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  const leafCard = new THREE.BufferGeometry();
  const lv = new Float32Array([
    0, 0, 0,        -0.16, 0.22, 0.02,   0, 0.42, -0.02,
    0, 0, 0,         0, 0.42, -0.02,     0.16, 0.22, 0.02,
  ]);
  leafCard.setAttribute('position', new THREE.BufferAttribute(lv, 3));
  leafCard.computeVertexNormals();

  // Radiating cluster of 11 overlapping crisp individual leaves at natural angles
  for (let i = 0; i < 11; i++) {
    const col = greens[i % 3];
    const lg = colorizeGeo(leafCard, col);
    const a = (i / 11) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const tilt = 0.52 + rng() * 0.95;
    const sc = 0.85 + rng() * 0.65;
    lg.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3((rng() - 0.5) * 0.26, (rng() - 0.5) * 0.22, (rng() - 0.5) * 0.26),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, a, (rng() - 0.5) * 0.5, 'YXZ')),
        new THREE.Vector3(sc, sc, sc)
      )
    );
    parts.push(lg);
  }
  leafCard.dispose();
  return safeMerge(parts, true);
}

// ============================================================================
// Detailed Single Red Apple (Close-Up Pedestal & Hero Tree)
// ============================================================================
function buildHeroApple(
  reg: FarmRegistry,
  appleGeo: THREE.BufferGeometry,
  leafGeo: THREE.BufferGeometry,
  appleMat: THREE.Material,
  stemMat: THREE.Material,
  leafMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'HeroApple';
  grp.scale.setScalar(scale);
  grp.add(addMesh(reg, appleGeo, appleMat, true, true, false));

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.085, 0),
    new THREE.Vector3(0.012, 0.145, 0.008),
    new THREE.Vector3(0.032, 0.188, 0.014),
  ]);
  grp.add(addMesh(reg, new THREE.TubeGeometry(stemCurve, 8, 0.011, 7, false), stemMat, true, false));

  const leaf = addMesh(reg, leafGeo, leafMat, true, true, false);
  leaf.position.set(0.014, 0.145, 0.006);
  leaf.rotation.set(0.55, 0.42, -1.05);
  grp.add(leaf);
  return grp;
}

// Dense Rounded-Ovoid Hanging Date Bunch Matching image_ed83490b.png!
function buildDetailedDateBunchGeo(seed: number, fruitCount = 26, stalkLen = 0.72): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  // Thick curved golden-tan arching stem emerging from the crown collar
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.25, 0),
    new THREE.Vector3(0.18, 0.18, 0.02),
    new THREE.Vector3(0.32, -0.05, 0.0),
    new THREE.Vector3(0.34, -stalkLen * 0.48, 0.0),
  ]);
  parts.push(colorizeGeo(new THREE.TubeGeometry(stalkCurve, 8, 0.042, 6, false), '#D69A4B'));

  // Radiating thin golden strands ending inside a heavy ovoid cluster of individual dates!
  const dateEll = new THREE.SphereGeometry(0.068, 6, 5);
  dateEll.scale(0.86, 1.38, 0.86);
  const clusterCenterY = -stalkLen * 0.86;
  const rx = 0.26;
  const ry = 0.34;

  const palette = ['#FFB703', '#F59E0B', '#F48C06', '#E57A1F'];
  for (let i = 0; i < fruitCount; i++) {
    const phi = Math.acos(1 - 2 * ((i + 0.5) / fruitCount));
    const theta = Math.PI * (1 + Math.sqrt(5)) * i + rng() * 0.25;
    const dx = Math.sin(phi) * Math.cos(theta) * rx * (0.85 + rng() * 0.22);
    const dy = Math.cos(phi) * ry * (0.88 + rng() * 0.20);
    const dz = Math.sin(phi) * Math.sin(theta) * rx * (0.85 + rng() * 0.22);
    const dg = colorizeGeo(dateEll, palette[i % palette.length]);
    dg.rotateZ((rng() - 0.5) * 0.4);
    dg.translate(0.34 + dx, clusterCenterY + dy, dz);
    parts.push(dg);
  }
  dateEll.dispose();
  return safeMerge(parts, true);
}

// High-detail hero bunch (used in Fruits close-up pedestal)
function buildDateBunch(
  reg: FarmRegistry,
  dateGeo: THREE.BufferGeometry,
  stalkMat: THREE.Material,
  dateGoldMat: THREE.Material,
  dateAmberMat: THREE.Material,
  capMat: THREE.Material,
  scale = 1.0,
  seed = 1
): THREE.Group {
  const rng = mulberry32(seed);
  const grp = new THREE.Group();
  grp.name = 'GoldenDateBunch';
  grp.scale.setScalar(scale);

  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.25, 0),
    new THREE.Vector3(0.08, 0.12, 0.02),
    new THREE.Vector3(0.11, -0.06, 0.0),
  ]);
  grp.add(addMesh(reg, new THREE.TubeGeometry(mainCurve, 10, 0.024, 8, false), stalkMat, true, true));

  const capGeo = new THREE.CylinderGeometry(0.026, 0.018, 0.022, 8);
  reg.geometries.push(capGeo);
  for (let s = 0; s < 9; s++) {
    const a = (s / 9) * Math.PI * 2 + (rng() - 0.5) * 0.18;
    const rad = 0.10 + rng() * 0.09;
    const strandLen = 0.52 + rng() * 0.22;
    const sc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.11, -0.04, 0),
      new THREE.Vector3(0.11 + Math.cos(a) * rad, -0.04 - strandLen * 0.45, Math.sin(a) * rad),
      new THREE.Vector3(0.11 + Math.cos(a) * rad * 0.72, -0.04 - strandLen, Math.sin(a) * rad * 0.72),
    ]);
    grp.add(addMesh(reg, new THREE.TubeGeometry(sc, 8, 0.010, 6, false), stalkMat, false, false));

    for (let d = 0; d < 5; d++) {
      const u = 0.22 + (d / 5) * 0.72;
      const pt = sc.getPointAt(u);
      const outX = Math.cos(a) * 0.036;
      const outZ = Math.sin(a) * 0.036;
      const dm = addMesh(reg, dateGeo, (s + d) % 2 === 0 ? dateGoldMat : dateAmberMat, true, true, false);
      dm.position.set(pt.x + outX, pt.y - 0.02, pt.z + outZ);
      dm.rotation.set(Math.sin(a) * 0.34, a, -Math.cos(a) * 0.34);
      dm.scale.setScalar(0.88 + rng() * 0.26);
      grp.add(dm);

      const cap = addMesh(reg, capGeo, capMat, false, false, false);
      cap.position.set(pt.x + outX * 0.45, pt.y + 0.058, pt.z + outZ * 0.45);
      grp.add(cap);
    }
  }
  return grp;
}

// ============================================================================
// Unique Apple Tree Builder (Reference image_a0ce7c13.png!)
// Open Y-fork branching limbs, crisp leaf-sprig canopy, HEAVY red apple load!
// ============================================================================
function buildUniqueAppleTreeGeo(
  seed: number,
  opts: {
    heightScale: number;
    trunkThick: number;
    branchSpread: number;
    appleCount: number;
    leafSprigs: number;
    showGraftTape?: boolean;
  }
): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  const H = opts.heightScale;
  const T = opts.trunkThick;
  const S = opts.branchSpread;

  // Slightly organic furrowed leaning trunk up to the iconic Y-fork!
  const leanX = (rng() - 0.5) * 0.36;
  const leanZ = (rng() - 0.5) * 0.28;
  const forkY = 2.05 * H;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.4, forkY * 0.45, leanZ * 0.4),
    new THREE.Vector3(leanX, forkY, leanZ),
  ]);
  const flare = colorizeGeo(new THREE.CylinderGeometry(0.18 * T, 0.32 * T, 0.46, 8), '#5D402E');
  flare.translate(0, 0.23, 0);
  parts.push(flare);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 8, 0.175 * T, 8, false);
  parts.push(colorizeGeo(trunkGeo, '#6E4E39'));
  trunkGeo.dispose();

  if (opts.showGraftTape) {
    const tapePt = trunkCurve.getPointAt(0.46);
    const tape = colorizeGeo(new THREE.CylinderGeometry(0.205 * T, 0.205 * T, 0.28, 10), '#F2E8C9');
    tape.translate(tapePt.x, tapePt.y, tapePt.z);
    parts.push(tape);
  }

  // Record twig anchor points so crisp leaf sprigs & bright red apples attach DIRECTLY to real branches!
  const twigTips: THREE.Vector3[] = [];
  const mainBoughCount = 3 + (seed % 2);
  for (let b = 0; b < mainBoughCount; b++) {
    const ba = (b / mainBoughCount) * Math.PI * 2 + (rng() - 0.5) * 0.5;
    const bLen = (2.15 + rng() * 0.72) * H;
    const spreadR = (1.15 + rng() * 0.58) * S;
    const mid = new THREE.Vector3(
      leanX + Math.cos(ba) * spreadR * 0.48,
      forkY + bLen * 0.46,
      leanZ + Math.sin(ba) * spreadR * 0.48
    );
    const end = new THREE.Vector3(
      leanX + Math.cos(ba) * spreadR,
      forkY + bLen * (0.76 + rng() * 0.26),
      leanZ + Math.sin(ba) * spreadR
    );
    const bCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(leanX, forkY - 0.08, leanZ), mid, end]);
    const bg = new THREE.TubeGeometry(bCurve, 6, 0.085 * T, 6, false);
    parts.push(colorizeGeo(bg, '#6E4E39'));
    bg.dispose();
    twigTips.push(mid.clone(), end.clone());

    // 3 radiating thin secondary limbs + leafy twig sub-branches per main bough!
    for (let s = 0; s < 3; s++) {
      const sa = ba + (s - 1) * (0.75 + rng() * 0.32);
      const sStart = bCurve.getPointAt(0.45 + s * 0.22);
      const sLen = (1.15 + rng() * 0.55) * S;
      const sEnd = new THREE.Vector3(
        sStart.x + Math.cos(sa) * sLen,
        sStart.y + (0.25 + rng() * 0.95) * H,
        sStart.z + Math.sin(sa) * sLen
      );
      const sCurve = new THREE.CatmullRomCurve3([
        sStart,
        sStart.clone().lerp(sEnd, 0.5).add(new THREE.Vector3(0, 0.14, 0)),
        sEnd,
      ]);
      const sg = new THREE.TubeGeometry(sCurve, 4, 0.042 * T, 5, false);
      parts.push(colorizeGeo(sg, '#654734'));
      sg.dispose();
      twigTips.push(sCurve.getPointAt(0.55), sEnd.clone());
    }
  }

  // Open airy layered leaf sprig clusters (letting sky peek through!)
  const sprigBase = buildLeafSprigGeo(seed * 7 + 3, ['#2F6E24', '#4D9628', '#7CC230']);
  for (let i = 0; i < opts.leafSprigs; i++) {
    const tip = twigTips[Math.floor(rng() * twigTips.length)];
    const sg = sprigBase.clone();
    const sc = 0.85 + rng() * 0.78;
    sg.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(
          tip.x + (rng() - 0.5) * 0.95 * S,
          tip.y + (rng() - 0.5) * 0.65 * H,
          tip.z + (rng() - 0.5) * 0.95 * S
        ),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler((rng() - 0.5) * 0.8, rng() * Math.PI * 2, (rng() - 0.5) * 0.8, 'YXZ')
        ),
        new THREE.Vector3(sc, sc, sc)
      )
    );
    parts.push(sg);
  }
  sprigBase.dispose();

  // Soft inner volume core tufts (small & asymmetrical so the crown stays airy & never blocky!)
  const tuftGeo = new THREE.IcosahedronGeometry(0.46, 0);
  for (let i = 0; i < 9; i++) {
    const tip = twigTips[i % twigTips.length];
    const tg = colorizeGeo(tuftGeo, i % 3 === 0 ? '#3E8226' : i % 3 === 1 ? '#57A42E' : '#7EC130');
    tg.scale(1.1 + rng() * 0.45, 0.72 + rng() * 0.3, 1.1 + rng() * 0.45);
    tg.translate(tip.x + (rng() - 0.5) * 0.45, tip.y + (rng() - 0.5) * 0.25, tip.z + (rng() - 0.5) * 0.45);
    parts.push(tg);
  }
  tuftGeo.dispose();

  // LOADED with bright crimson red apples hanging right along branches & twig tips!
  const apGeo = new THREE.SphereGeometry(0.115, 6, 5);
  const appleCols = ['#E63946', '#D62839', '#F2555A', '#CC2232'];
  for (let i = 0; i < opts.appleCount; i++) {
    const tip = twigTips[Math.floor(rng() * twigTips.length)];
    const ag = colorizeGeo(apGeo, appleCols[i % appleCols.length]);
    const sc = 0.82 + rng() * 0.42;
    ag.scale(sc, sc * 0.94, sc);
    ag.translate(
      tip.x + (rng() - 0.5) * 1.12 * S,
      tip.y + (rng() - 0.5) * 0.72 * H - 0.10,
      tip.z + (rng() - 0.5) * 1.12 * S
    );
    parts.push(ag);
  }
  apGeo.dispose();

  return safeMerge(parts, true);
}

// ============================================================================
// Unique Saudi Date Palm Builder (Reference image_ed83490b.png!)
// Thick scaly diamond-ringed trunk, fibrous collar, dense feathery fronds, MANY golden bunches!
// ============================================================================
function buildUniqueDatePalmGeo(
  seed: number,
  opts: {
    height: number;
    trunkThick: number;
    leanX: number;
    leanZ: number;
    frondCount: number;
    bunchCount: number;
    datesPerBunch: number;
  }
): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  const H = opts.height;
  const T = opts.trunkThick;

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(opts.leanX * 0.25, H * 0.35, opts.leanZ * 0.25),
    new THREE.Vector3(opts.leanX * 0.65, H * 0.70, opts.leanZ * 0.65),
    new THREE.Vector3(opts.leanX, H, opts.leanZ),
  ]);

  // Stocky flared armored diamond-scale trunk (NOT smooth cylinder!)
  const segs = 18;
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, segs, 0.34 * T, 10, false);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const c = trunkCurve.getPointAt(u);
    const flare = u < 0.18 ? 1.38 - u * 2.1 : 1.0 - (u - 0.18) * 0.30;
    const rib = i % 2 === 0 ? 1.08 : 0.94;
    for (let j = 0; j <= 10; j++) {
      const idx = i * 11 + j;
      pos.setXYZ(
        idx,
        c.x + (pos.getX(idx) - c.x) * flare * rib,
        c.y + (pos.getY(idx) - c.y) * flare * rib,
        c.z + (pos.getZ(idx) - c.z) * flare * rib
      );
    }
  }
  trunkGeo.computeVertexNormals();
  parts.push(colorizeGeo(trunkGeo, '#7C5131'));
  trunkGeo.dispose();

  // Overlapping chunky horizontal diamond-scale bark rings all the way up trunk
  const ringGeo = new THREE.TorusGeometry(0.32 * T, 0.088 * T, 5, 9);
  ringGeo.rotateX(Math.PI * 0.5);
  const ringSteps = Math.max(10, Math.round(H * 2.4));
  for (let r = 1; r < ringSteps; r++) {
    const u = r / ringSteps;
    const pt = trunkCurve.getPointAt(u);
    const rg = colorizeGeo(ringGeo, r % 2 === 0 ? '#653F23' : '#96653E');
    const sc = u < 0.2 ? 1.32 - u * 1.4 : 1.02 - u * 0.28;
    rg.scale(sc, 0.72, sc);
    rg.rotateY((r % 2) * 0.35);
    rg.translate(pt.x, pt.y, pt.z);
    parts.push(rg);
  }
  ringGeo.dispose();

  // Distinct bulbous fibrous dark-brown crown collar ("skirt") beneath fronds (image_ed83490b.png!)
  const collar = colorizeGeo(new THREE.CylinderGeometry(0.46 * T, 0.34 * T, 0.92, 10), '#5B381E');
  collar.translate(opts.leanX, H - 0.35, opts.leanZ);
  parts.push(collar);

  // Dense arching fountain crown of 18-26 sharp feathery pinnate fronds in 3 tiers!
  const frondUpper = buildFeatheryPalmFrondGeo(2.85, 1.35, 0.15, 16, 0.84);
  const frondMid = buildFeatheryPalmFrondGeo(3.55, 0.78, -0.58, 18, 0.94);
  const frondLower = buildFeatheryPalmFrondGeo(3.35, 0.28, -1.25, 16, 0.88);
  const frondColors = ['#537E2F', '#6B9935', '#87A93A', '#446D28'];
  for (let f = 0; f < opts.frondCount; f++) {
    const tier = f % 3;
    const ang = (f / opts.frondCount) * Math.PI * 2 + (rng() - 0.5) * 0.12;
    const base = tier === 0 ? frondUpper : tier === 1 ? frondMid : frondLower;
    const fg = colorizeGeo(base, frondColors[(f + tier) % frondColors.length]);
    const tiltZ = tier === 0 ? 0.34 : tier === 1 ? 0.05 : -0.18;
    const sc = 0.88 + rng() * 0.22;
    fg.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(opts.leanX, H + 0.08 - tier * 0.08, opts.leanZ),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ang, tiltZ, 'YXZ')),
        new THREE.Vector3(sc, sc, sc)
      )
    );
    parts.push(fg);
  }
  frondUpper.dispose();
  frondMid.dispose();
  frondLower.dispose();

  // Abundant heavy hanging golden-amber date bunches ALL AROUND the fibrous collar!
  const bunchBase = buildDetailedDateBunchGeo(seed * 13 + 5, opts.datesPerBunch, 0.76);
  for (let b = 0; b < opts.bunchCount; b++) {
    const ba = (b / opts.bunchCount) * Math.PI * 2 + (rng() - 0.5) * 0.18;
    const bg = bunchBase.clone();
    const sc = 0.82 + rng() * 0.42;
    const dropY = b % 2 === 0 ? -0.22 : -0.46;
    bg.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(
          opts.leanX + Math.cos(ba) * 0.42 * T,
          H + dropY,
          opts.leanZ + Math.sin(ba) * 0.42 * T
        ),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -ba, 0, 'YXZ')),
        new THREE.Vector3(sc, sc, sc)
      )
    );
    parts.push(bg);
  }
  bunchBase.dispose();

  return safeMerge(parts, true);
}

// ============================================================================
// Stylized Bangladeshi Farmer (Checked Lungi, Closed Peaceful Mouth!)
// ============================================================================
function buildBangladeshiFarmer(reg: FarmRegistry): {
  group: THREE.Group;
  rightArm: THREE.Group;
  headPivot: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'AppleDate_Farmer';
  const lungiTex = createLungiTexture();
  const gamchaTex = createGamchaTexture();
  if (lungiTex) reg.textures.push(lungiTex);
  if (gamchaTex) reg.textures.push(gamchaTex);

  const skinMat = makeMat(reg, '#A86D48', { roughness: 0.72, metalness: 0.03 });
  const hairMat = makeMat(reg, '#242228', { roughness: 0.78, metalness: 0.02 });
  const shirtMat = makeMat(reg, '#F8F9FA', { roughness: 0.80, metalness: 0.02 });
  const lungiMat = makeMat(reg, '#FFFFFF', { map: lungiTex, roughness: 0.84, metalness: 0.02 });
  const gamchaMat = makeMat(reg, '#FFFFFF', { map: gamchaTex, roughness: 0.82, metalness: 0.02 });
  const sandalMat = makeMat(reg, '#5C3D28', { roughness: 0.80, metalness: 0.02 });
  const eyeMat = makeMat(reg, '#1D222B', { roughness: 0.35, metalness: 0.05 });

  for (const side of [-1, 1] as const) {
    const sandal = addMesh(reg, new THREE.BoxGeometry(0.11, 0.04, 0.22), sandalMat);
    sandal.position.set(side * 0.11, 0.02, 0.02);
    group.add(sandal);
    const ankle = addMesh(reg, new THREE.CylinderGeometry(0.055, 0.048, 0.24, 12), skinMat);
    ankle.position.set(side * 0.11, 0.15, 0);
    group.add(ankle);
  }
  const lungi = addMesh(reg, new THREE.CylinderGeometry(0.195, 0.245, 0.72, 20), lungiMat);
  lungi.position.y = 0.56;
  group.add(lungi);
  const torso = addMesh(reg, new THREE.CylinderGeometry(0.205, 0.215, 0.58, 20), shirtMat);
  torso.position.y = 1.13;
  group.add(torso);
  const gamcha = addMesh(reg, new THREE.TorusGeometry(0.16, 0.045, 10, 22), gamchaMat);
  gamcha.rotation.x = Math.PI * 0.5 + 0.16;
  gamcha.position.set(0, 1.42, 0.02);
  group.add(gamcha);
  const neck = addMesh(reg, new THREE.CylinderGeometry(0.068, 0.078, 0.12, 12), skinMat);
  neck.position.y = 1.48;
  group.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.54, 0);
  group.add(headPivot);
  const headGeo = new THREE.SphereGeometry(0.155, 22, 18);
  headGeo.scale(0.95, 1.06, 0.96);
  const head = addMesh(reg, headGeo, skinMat);
  head.position.y = 0.12;
  headPivot.add(head);
  const hair = addMesh(reg, new THREE.SphereGeometry(0.162, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  hair.position.set(0, 0.145, -0.015);
  hair.rotation.x = -0.22;
  headPivot.add(hair);

  const eyeGeo = new THREE.SphereGeometry(0.018, 10, 8);
  reg.geometries.push(eyeGeo);
  for (const side of [-1, 1] as const) {
    const eye = addMesh(reg, eyeGeo, eyeMat, false, false, false);
    eye.position.set(side * 0.055, 0.125, 0.132);
    headPivot.add(eye);
  }
  const closedSmile = addMesh(reg, new THREE.TorusGeometry(0.036, 0.008, 6, 12, Math.PI), sandalMat, false, false);
  closedSmile.rotation.z = Math.PI;
  closedSmile.position.set(0, 0.068, 0.138);
  headPivot.add(closedSmile);

  const buildArm = (side: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.24, 1.36, 0);
    const sleeve = addMesh(reg, new THREE.CylinderGeometry(0.064, 0.058, 0.24, 12), shirtMat);
    sleeve.position.y = -0.10;
    pivot.add(sleeve);
    const forearm = addMesh(reg, new THREE.CylinderGeometry(0.048, 0.040, 0.28, 12), skinMat);
    forearm.position.set(0, -0.32, 0.02);
    forearm.rotation.x = -0.25;
    pivot.add(forearm);
    const hand = addMesh(reg, new THREE.SphereGeometry(0.048, 12, 10), skinMat);
    hand.position.set(0, -0.45, 0.06);
    pivot.add(hand);
    group.add(pivot);
    return pivot;
  };
  const rightArm = buildArm(1);
  const leftArm = buildArm(-1);
  leftArm.rotation.set(-0.34, 0, 0.16);
  return { group, rightArm, headPivot };
}

// ============================================================================
// Wilted / Yellowing Saplings (Heatwave Struggle Beat Option)
// ============================================================================
function buildWiltedSaplings(reg: FarmRegistry): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'AppleDate_WiltedSaplings';
  const stemMat = makeMat(reg, '#8C7444', { roughness: 0.85, metalness: 0.02 });
  const wiltMat = makeMat(reg, '#D4B742', { roughness: 0.82, side: THREE.DoubleSide });
  const leafGeo = buildLeafGeo();
  reg.geometries.push(leafGeo);

  for (const [i, [sx, sy, sz]] of [
    [0, [-1.15, 0.0, 4.2]],
    [1, [0.05, 0.0, 4.9]],
    [2, [1.15, 0.0, 4.3]],
  ] as Array<[number, [number, number, number]]>) {
    const sap = new THREE.Group();
    sap.position.set(sx, sy, sz);
    const bendCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08 * (i % 2 === 0 ? 1 : -1), 0.38, 0.05),
      new THREE.Vector3(0.24 * (i % 2 === 0 ? 1 : -1), 0.62, 0.12),
    ]);
    sap.add(addMesh(reg, new THREE.TubeGeometry(bendCurve, 8, 0.028, 7, false), stemMat, true, true));
    for (let l = 0; l < 5; l++) {
      const pt = bendCurve.getPointAt(0.45 + (l / 5) * 0.5);
      const lf = addMesh(reg, leafGeo, wiltMat, false, false, false);
      lf.position.copy(pt);
      lf.scale.setScalar(1.4);
      lf.rotation.set(1.35 + l * 0.1, l * 1.4, 0.45);
      sap.add(lf);
    }
    grp.add(sap);
  }
  return grp;
}

// ============================================================================
// Bamboo Fence Segment Helper
// ============================================================================
function buildBambooFenceGeo(length = 3.6, height = 0.96): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const x of [-length * 0.5, 0, length * 0.5]) {
    const p = colorizeGeo(new THREE.CylinderGeometry(0.052, 0.064, height, 6), '#A68850');
    p.translate(x, height * 0.5, 0);
    parts.push(p);
  }
  for (const ry of [0.32, 0.70]) {
    const r = colorizeGeo(new THREE.BoxGeometry(length + 0.06, 0.062, 0.048), '#C8AC6B');
    r.translate(0, ry, 0);
    parts.push(r);
  }
  return safeMerge(parts, true);
}

// ============================================================================
// 6 Varied Rural Bangladeshi House Styles (Along Paved Main Road!)
// ============================================================================
type BDHouseStyle =
  | 'tin-silver'
  | 'tin-rust-hip'
  | 'mud-thatch'
  | 'pucca-2story'
  | 'tea-stall'
  | 'courtyard-lshape';

function buildBangladeshiHouse(
  reg: FarmRegistry,
  style: BDHouseStyle,
  mats: {
    plinthMat: THREE.Material;
    wallWhiteMat: THREE.Material;
    wallMintMat: THREE.Material;
    wallBlueMat: THREE.Material;
    wallPeachMat: THREE.Material;
    wallMudMat: THREE.Material;
    roofTinSilverMat: THREE.Material;
    roofTinRustMat: THREE.Material;
    roofThatchMat: THREE.Material;
    roofConcreteMat: THREE.Material;
    awningRedMat: THREE.Material;
    woodDarkMat: THREE.Material;
    bambooMat: THREE.Material;
    trimBlueMat: THREE.Material;
    trimGreenMat: THREE.Material;
    strawMat: THREE.Material;
  },
  seed: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = `BDHouse_${style}_${seed}`;

  if (style === 'pucca-2story') {
    const plinth = addMesh(reg, new THREE.BoxGeometry(8.2, 0.48, 6.2), mats.plinthMat, false, true);
    plinth.position.y = 0.24;
    g.add(plinth);
    const ground = addMesh(reg, new THREE.BoxGeometry(7.2, 2.9, 5.0), mats.wallMintMat, true, true);
    ground.position.y = 0.48 + 1.45;
    g.add(ground);
    const floorSlab = addMesh(reg, new THREE.BoxGeometry(7.8, 0.22, 5.8), mats.roofConcreteMat, true, true);
    floorSlab.position.set(0, 3.49, 0.28);
    g.add(floorSlab);
    const upper = addMesh(reg, new THREE.BoxGeometry(6.8, 2.7, 4.6), mats.wallWhiteMat, true, true);
    upper.position.set(0, 3.6 + 1.35, -0.15);
    g.add(upper);
    // Flat concrete roof + parapet wall
    const roof = addMesh(reg, new THREE.BoxGeometry(7.4, 0.24, 5.2), mats.roofConcreteMat, true, true);
    roof.position.set(0, 6.42, -0.15);
    g.add(roof);
    const parapet = addMesh(reg, new THREE.BoxGeometry(7.35, 0.65, 0.22), mats.trimGreenMat, true, true);
    parapet.position.set(0, 6.86, 2.34);
    g.add(parapet);
    // Balcony rail
    const rail = addMesh(reg, new THREE.BoxGeometry(6.9, 0.72, 0.16), mats.trimBlueMat, true, true);
    rail.position.set(0, 3.96, 3.02);
    g.add(rail);
    // Windows & door
    const door = addMesh(reg, new THREE.BoxGeometry(1.15, 1.9, 0.14), mats.woodDarkMat, false, false);
    door.position.set(0, 0.48 + 0.95, 2.52);
    g.add(door);
    for (const wx of [-2.2, 2.2]) {
      const w1 = addMesh(reg, new THREE.BoxGeometry(1.05, 0.95, 0.14), mats.trimBlueMat, false, false);
      w1.position.set(wx, 1.95, 2.52);
      g.add(w1);
      const w2 = addMesh(reg, new THREE.BoxGeometry(1.05, 0.95, 0.14), mats.trimBlueMat, false, false);
      w2.position.set(wx, 4.95, 2.18);
      g.add(w2);
    }
    return g;
  }

  if (style === 'tea-stall') {
    // Colorful roadside Tong Dokan village tea stall with striped awning & wooden bench
    const plinth = addMesh(reg, new THREE.BoxGeometry(5.0, 0.32, 3.6), mats.plinthMat, false, true);
    plinth.position.y = 0.16;
    g.add(plinth);
    const body = addMesh(reg, new THREE.BoxGeometry(4.2, 2.4, 2.8), mats.wallBlueMat, true, true);
    body.position.y = 0.32 + 1.2;
    g.add(body);
    const roof = addMesh(reg, new THREE.BoxGeometry(5.2, 0.12, 3.8), mats.roofTinSilverMat, true, true);
    roof.position.set(0, 2.84, 0.18);
    roof.rotation.x = 0.16;
    g.add(roof);
    const awning = addMesh(reg, new THREE.BoxGeometry(4.8, 0.10, 1.5), mats.awningRedMat, true, true);
    awning.position.set(0, 2.12, 1.92);
    awning.rotation.x = 0.32;
    g.add(awning);
    const counter = addMesh(reg, new THREE.BoxGeometry(2.8, 0.92, 0.52), mats.woodDarkMat, true, true);
    counter.position.set(0, 0.78, 1.52);
    g.add(counter);
    const bench = addMesh(reg, new THREE.BoxGeometry(2.4, 0.12, 0.48), mats.bambooMat, true, true);
    bench.position.set(0, 0.48, 2.42);
    g.add(bench);
    return g;
  }

  if (style === 'tin-rust-hip') {
    // Chouchala 4-sloped hip roof rusted tin house with cream/peach plaster walls
    const w = 6.8;
    const d = 4.6;
    const plinth = addMesh(reg, new THREE.BoxGeometry(w + 1.4, 0.48, d + 1.8), mats.plinthMat, false, true);
    plinth.position.y = 0.24;
    g.add(plinth);
    const body = addMesh(reg, new THREE.BoxGeometry(w, 2.75, d), mats.wallPeachMat, true, true);
    body.position.y = 0.48 + 1.375;
    g.add(body);
    const hip = addMesh(reg, new THREE.ConeGeometry(5.4, 2.25, 4), mats.roofTinRustMat, true, true);
    hip.position.y = 4.34;
    hip.rotation.y = Math.PI * 0.25;
    hip.scale.set(1.18, 1.0, 0.86);
    g.add(hip);
    const door = addMesh(reg, new THREE.BoxGeometry(0.95, 1.8, 0.12), mats.trimGreenMat, false, false);
    door.position.set(0, 1.38, d * 0.5 + 0.02);
    g.add(door);
    for (const wx of [-2.0, 2.0]) {
      const win = addMesh(reg, new THREE.BoxGeometry(0.88, 0.82, 0.12), mats.trimGreenMat, false, false);
      win.position.set(wx, 2.05, d * 0.5 + 0.02);
      g.add(win);
    }
    return g;
  }

  if (style === 'courtyard-lshape') {
    // L-shaped ochre homestead bari
    const main = buildBangladeshiHouse(reg, 'tin-silver', mats, seed * 3);
    g.add(main);
    const wing = buildBangladeshiHouse(reg, 'mud-thatch', mats, seed * 3 + 1);
    wing.position.set(5.4, 0, 2.2);
    wing.rotation.y = -Math.PI * 0.5;
    wing.scale.setScalar(0.84);
    g.add(wing);
    return g;
  }

  // Dochala pitched corrugated silver tin house OR traditional mud-walled thatched matir ghor!
  const isMud = style === 'mud-thatch';
  const w = isMud ? 5.2 : 6.4;
  const d = isMud ? 3.8 : 4.2;
  const wallH = isMud ? 2.5 : 2.8;
  const roofMat = isMud ? mats.roofThatchMat : mats.roofTinSilverMat;
  const wallMat = isMud ? mats.wallMudMat : seed % 2 === 0 ? mats.wallWhiteMat : mats.wallMintMat;

  const plinth = addMesh(reg, new THREE.BoxGeometry(w + 1.4, 0.48, d + 2.2), mats.plinthMat, false, true);
  plinth.position.set(0, 0.24, 0.45);
  g.add(plinth);
  const body = addMesh(reg, new THREE.BoxGeometry(w, wallH, d), wallMat, true, true);
  body.position.y = 0.48 + wallH * 0.5;
  g.add(body);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-d * 0.5, 0);
  gableShape.lineTo(0, isMud ? 1.85 : 1.55);
  gableShape.lineTo(d * 0.5, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: w, bevelEnabled: false });
  gableGeo.rotateY(Math.PI * 0.5);
  gableGeo.translate(-w * 0.5, 0.48 + wallH, 0);
  g.add(addMesh(reg, gableGeo, wallMat, true, true));

  const roofH = isMud ? 1.95 : 1.65;
  const slopeLen = Math.hypot(d * 0.5 + 0.95, roofH);
  const slopeAng = Math.atan2(roofH, d * 0.5 + 0.95);
  const thick = isMud ? 0.26 : 0.10;
  const slabGeo = new THREE.BoxGeometry(w + 1.35, thick, slopeLen);
  reg.geometries.push(slabGeo);
  for (const side of [-1, 1] as const) {
    const slab = addMesh(reg, slabGeo, roofMat, true, true, false);
    slab.position.set(0, 0.48 + wallH + roofH * 0.5 - 0.12, side * (d * 0.25 + 0.36));
    slab.rotation.x = side * slopeAng;
    g.add(slab);
  }
  const ridge = addMesh(reg, new THREE.CylinderGeometry(0.12, 0.12, w + 1.45, 8), isMud ? mats.strawMat : mats.woodDarkMat, true, true);
  ridge.rotation.z = Math.PI * 0.5;
  ridge.position.y = 0.48 + wallH + roofH - 0.04;
  g.add(ridge);

  const verandaAwning = addMesh(reg, new THREE.BoxGeometry(w + 1.2, 0.09, 1.85), roofMat, true, true);
  verandaAwning.position.set(0, 0.48 + wallH * 0.72, d * 0.5 + 0.85);
  verandaAwning.rotation.x = 0.28;
  g.add(verandaAwning);
  for (const px of [-w * 0.46, -w * 0.16, w * 0.16, w * 0.46]) {
    const post = addMesh(reg, new THREE.CylinderGeometry(0.055, 0.065, wallH * 0.68, 6), mats.bambooMat, true, true);
    post.position.set(px, 0.48 + wallH * 0.34, d * 0.5 + 1.48);
    g.add(post);
  }
  const door = addMesh(reg, new THREE.BoxGeometry(0.95, 1.75, 0.12), isMud ? mats.woodDarkMat : mats.trimBlueMat, false, false);
  door.position.set(-w * 0.18, 0.48 + 0.88, d * 0.5 + 0.02);
  g.add(door);
  for (const wx of [w * 0.22, -w * 0.38]) {
    const win = addMesh(reg, new THREE.BoxGeometry(0.88, 0.82, 0.12), isMud ? mats.woodDarkMat : mats.trimBlueMat, false, false);
    win.position.set(wx, 0.48 + wallH * 0.58, d * 0.5 + 0.02);
    g.add(win);
  }
  return g;
}

function buildHaystack(reg: FarmRegistry, strawMat: THREE.Material, bambooMat: THREE.Material, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const base = addMesh(reg, new THREE.CylinderGeometry(1.42, 1.68, 1.05, 12), strawMat, true, true);
  base.position.y = 0.525;
  g.add(base);
  const dome = addMesh(reg, new THREE.ConeGeometry(1.52, 2.05, 12), strawMat, true, true);
  dome.position.y = 1.98;
  g.add(dome);
  const pole = addMesh(reg, new THREE.CylinderGeometry(0.055, 0.075, 3.65, 6), bambooMat, true, false);
  pole.position.y = 1.82;
  g.add(pole);
  return g;
}

// ============================================================================
// Native Bangladeshi Trees & Kashmir Alpine Pine
// ============================================================================
function buildCoconutPalmArchetypeGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.45, 3.0, 0.12),
    new THREE.Vector3(1.15, 6.2, 0.28),
    new THREE.Vector3(1.65, 9.2, 0.36),
  ]);
  parts.push(colorizeGeo(new THREE.TubeGeometry(curve, 12, 0.22, 8, false), '#8E6B4C'));
  const frond = buildFeatheryPalmFrondGeo(3.6, 0.72, -0.78, 11, 0.76);
  for (let f = 0; f < 10; f++) {
    const fg = colorizeGeo(frond, f % 2 === 0 ? '#4E9A2E' : '#3C7E24');
    fg.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(1.65, 9.15, 0.36),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (f / 10) * Math.PI * 2, f % 2 === 0 ? 0.18 : -0.14, 'YXZ')),
        new THREE.Vector3(1.0, 1.0, 1.0)
      )
    );
    parts.push(fg);
  }
  frond.dispose();
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2;
    const nut = colorizeGeo(new THREE.SphereGeometry(0.18, 6, 5), '#6EA634');
    nut.translate(1.65 + Math.cos(a) * 0.26, 8.75, 0.36 + Math.sin(a) * 0.26);
    parts.push(nut);
  }
  return safeMerge(parts, true);
}

function buildSupariBetelPalmGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = colorizeGeo(new THREE.CylinderGeometry(0.10, 0.16, 10.6, 7), '#9E856B');
  trunk.translate(0, 5.3, 0);
  parts.push(trunk);
  const frond = buildFeatheryPalmFrondGeo(1.75, 0.42, -0.35, 8, 0.56);
  for (let f = 0; f < 8; f++) {
    const fg = colorizeGeo(frond, f % 2 === 0 ? '#5AA832' : '#40862A');
    fg.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(0, 10.5, 0),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (f / 8) * Math.PI * 2, 0.12, 'YXZ')),
        new THREE.Vector3(1, 1, 1)
      )
    );
    parts.push(fg);
  }
  frond.dispose();
  return safeMerge(parts, true);
}

function buildBananaPlantGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = colorizeGeo(new THREE.CylinderGeometry(0.16, 0.22, 2.25, 7), '#84B84A');
  stem.translate(0, 1.12, 0);
  parts.push(stem);
  const blade = new THREE.BoxGeometry(2.15, 0.04, 0.62);
  blade.translate(1.08, 0.0, 0);
  for (let l = 0; l < 6; l++) {
    const lg = colorizeGeo(blade, l % 2 === 0 ? '#68B630' : '#4D9626');
    lg.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(0, 2.15 + (l % 2) * 0.20, 0),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (l / 6) * Math.PI * 2 + 0.2, 0.26 - (l % 2) * 0.22, 'YXZ')),
        new THREE.Vector3(0.9 + (l % 3) * 0.12, 1.0, 1.0)
      )
    );
    parts.push(lg);
  }
  blade.dispose();
  return safeMerge(parts, true);
}

function buildBambooGroveGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rng = mulberry32(7733);
  for (let c = 0; c < 7; c++) {
    const ox = (rng() - 0.5) * 1.4;
    const oz = (rng() - 0.5) * 1.4;
    const h = 6.2 + rng() * 3.4;
    const lean = (rng() - 0.5) * 0.22;
    const culm = colorizeGeo(new THREE.CylinderGeometry(0.06, 0.10, h, 5), c % 2 === 0 ? '#6CA638' : '#85BC44');
    culm.translate(0, h * 0.5, 0);
    culm.rotateZ(lean);
    culm.translate(ox, 0, oz);
    parts.push(culm);

    const tuft = colorizeGeo(new THREE.IcosahedronGeometry(0.95, 0), c % 2 === 0 ? '#4E9A2E' : '#74B832');
    tuft.scale(1.15, 0.65, 1.15);
    tuft.translate(ox - Math.sin(lean) * h * 0.85, h * 0.86, oz);
    parts.push(tuft);
  }
  return safeMerge(parts, true);
}

function buildLayeredPineGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = colorizeGeo(new THREE.CylinderGeometry(0.18, 0.28, 1.4, 6), '#5C402C');
  trunk.translate(0, 0.7, 0);
  parts.push(trunk);
  for (const [y, r, h, col] of [
    [1.85, 2.2, 2.1, '#26564A'],
    [3.15, 1.75, 2.0, '#2F6A58'],
    [4.35, 1.25, 1.85, '#3B7C66'],
    [5.35, 0.72, 1.4, '#EDF6FC'],
  ] as Array<[number, number, number, string]>) {
    const cg = colorizeGeo(new THREE.ConeGeometry(r, h, 7), col);
    cg.translate(0, y, 0);
    parts.push(cg);
  }
  return safeMerge(parts, true);
}

function buildHorizonCanopyGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const base = new THREE.IcosahedronGeometry(1.0, 0);
  for (const [px, py, pz, s, col] of [
    [0, 0.2, 0, 1.2, '#3D882E'],
    [-0.95, -0.1, 0.35, 0.9, '#2E6C2A'],
    [0.95, -0.1, -0.25, 0.92, '#58A432'],
  ] as Array<[number, number, number, number, string]>) {
    const g = colorizeGeo(base, col);
    g.scale(s, s * 0.65, s);
    g.translate(px, py, pz);
    parts.push(g);
  }
  base.dispose();
  return safeMerge(parts, true);
}

// ============================================================================
// Main Apple & Saudi Date Farm Controller API
// ============================================================================
export interface AppleDateFarmController {
  root: THREE.Group;
  applyConfig: (cfg: AppleDateFarmConfig) => void;
  update: (elapsed: number, delta: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

export function createAppleDateFarm(
  initialConfig: AppleDateFarmConfig
): AppleDateFarmController {
  const root = new THREE.Group();
  root.name = 'AppleDateFarmRoot';

  let config: AppleDateFarmConfig = { ...initialConfig };
  const reg: FarmRegistry = { geometries: [], materials: [], textures: [] };

  const sky = createBrightSkyDome(config.weather);
  root.add(sky.mesh, sky.sunDisc);

  // Textures
  const soilTex = createTilledSoilTexture();
  const roadTex = createDirtRoadTexture();
  const pavedTex = createPavedRoadTexture();
  const meadowTex = createMeadowTexture();
  const dateBarkTex = createDateBarkTexture();
  const appleBarkTex = createAppleBarkTexture();
  const tinSilverTex = createCorrugatedTinTexture('#CFD8E3', '#8B6F52', 110);
  const tinRustTex = createCorrugatedTinTexture('#B8643D', '#7C3A1E', 220);
  const thatchTex = createThatchTexture();
  for (const t of [soilTex, roadTex, pavedTex, meadowTex, dateBarkTex, appleBarkTex, tinSilverTex, tinRustTex, thatchTex]) {
    if (t) reg.textures.push(t);
  }

  // Materials (pure matte-satin PBR, zero outlines)
  const meadowMat = makeMat(reg, '#FFFFFF', { map: meadowTex, roughness: 0.86, metalness: 0.02 });
  const soilMat = makeMat(reg, '#FFFFFF', { map: soilTex, roughness: 0.88, metalness: 0.03 });
  const roadMat = makeMat(reg, '#FFFFFF', { map: roadTex, roughness: 0.88, metalness: 0.02, polygonOffset: true });
  const pavedMat = makeMat(reg, '#FFFFFF', { map: pavedTex, roughness: 0.82, metalness: 0.04, polygonOffset: true });
  const sandyBasinMat = makeMat(reg, '#E2BE88', { roughness: 0.90, metalness: 0.02, polygonOffset: true });
  const dateGroundMat = makeMat(reg, '#D8B47E', { roughness: 0.92, metalness: 0.02, polygonOffset: true });
  const mulchMat = makeMat(reg, '#C2955A', { roughness: 0.90, metalness: 0.02, polygonOffset: true });
  const waterChannelMat = makeMat(reg, '#3BA8C8', { roughness: 0.18, metalness: 0.16, transparent: true, opacity: 0.86, polygonOffset: true });
  const pondWaterMat = makeMat(reg, '#2E9BB2', { roughness: 0.16, metalness: 0.18, transparent: true, opacity: 0.90, polygonOffset: true });
  const appleMat = makeMat(reg, '#FFFFFF', { vertexColors: true, roughness: 0.30, metalness: 0.05 });
  const stemMat = makeMat(reg, '#5E3D26', { roughness: 0.80, metalness: 0.03 });
  const leafMat = makeMat(reg, '#4C9A2A', { roughness: 0.65, metalness: 0.04, side: THREE.DoubleSide });
  const stalkMat = makeMat(reg, '#F2852C', { roughness: 0.66, metalness: 0.05 });
  const dateGoldMat = makeMat(reg, '#FFB703', { roughness: 0.42, metalness: 0.06 });
  const dateAmberMat = makeMat(reg, '#F4A261', { roughness: 0.46, metalness: 0.05 });
  const capMat = makeMat(reg, '#D4B483', { roughness: 0.78, metalness: 0.02 });
  const woodFenceMat = makeMat(reg, '#9E6E46', { roughness: 0.80, metalness: 0.03 });
  const bambooMat = makeMat(reg, '#C2A864', { roughness: 0.80, metalness: 0.03 });
  const strawMat = makeMat(reg, '#DFC072', { roughness: 0.90, metalness: 0.02 });
  const wallWhiteMat = makeMat(reg, '#F4F1EA', { roughness: 0.80, metalness: 0.02 });
  const wallMintMat = makeMat(reg, '#DDF0E4', { roughness: 0.82, metalness: 0.02 });
  const wallBlueMat = makeMat(reg, '#8EC5E0', { roughness: 0.78, metalness: 0.03 });
  const wallPeachMat = makeMat(reg, '#F2D3B8', { roughness: 0.82, metalness: 0.02 });
  const wallMudMat = makeMat(reg, '#BC8D64', { roughness: 0.88, metalness: 0.02 });
  const roofTinSilverMat = makeMat(reg, '#FFFFFF', { map: tinSilverTex, roughness: 0.48, metalness: 0.28 });
  const roofTinRustMat = makeMat(reg, '#FFFFFF', { map: tinRustTex, roughness: 0.66, metalness: 0.16 });
  const roofThatchMat = makeMat(reg, '#FFFFFF', { map: thatchTex, roughness: 0.92, metalness: 0.02 });
  const roofConcreteMat = makeMat(reg, '#C8C6BE', { roughness: 0.88, metalness: 0.03 });
  const awningRedMat = makeMat(reg, '#D94848', { roughness: 0.76, metalness: 0.03 });
  const trimBlueMat = makeMat(reg, '#356F96', { roughness: 0.62, metalness: 0.06 });
  const trimGreenMat = makeMat(reg, '#2E7D5B', { roughness: 0.66, metalness: 0.04 });
  const signRedMat = makeMat(reg, '#E63946', { roughness: 0.56, metalness: 0.04 });
  const signGoldMat = makeMat(reg, '#FFB703', { roughness: 0.52, metalness: 0.05 });
  const canopyLimeMat = makeMat(reg, '#8AC926', { roughness: 0.70, metalness: 0.05 });
  const canopyMidMat = makeMat(reg, '#55A630', { roughness: 0.72, metalness: 0.05 });
  // DoubleSide lets crisp leaf cards & sharp palm leaflets read cleanly from EVERY angle!
  const instTreeMat = makeMat(reg, '#FFFFFF', { vertexColors: true, roughness: 0.68, metalness: 0.04, side: THREE.DoubleSide });
  const cloudMat = makeMat(reg, '#FFFFFF', { roughness: 0.90, metalness: 0.0, emissive: '#FFFFFF', emissiveIntensity: 0.22 });

  const appleGeo = buildAppleBodyGeo();
  const dateGeo = buildDateFruitGeo();
  const leafGeo = buildLeafGeo();
  const lobeGeo = new THREE.SphereGeometry(1, 20, 14);
  reg.geometries.push(appleGeo, dateGeo, leafGeo, lobeGeo);

  const _dummy = new THREE.Object3D();

  // ============================================================================
  // A. ENVIRONMENT BACKDROPS
  // ============================================================================
  // A1. Kashmir Snowy Mountains
  const envKashmir = new THREE.Group();
  envKashmir.name = 'Env_KashmirMountains';
  const snowMat = makeMat(reg, '#FFFFFF', { roughness: 0.66, metalness: 0.04 });
  const glacialMat = makeMat(reg, '#E5F2FA', { roughness: 0.62, metalness: 0.04 });
  const rockMat = makeMat(reg, '#6B829E', { roughness: 0.78, metalness: 0.04 });
  const kFloor = addMesh(reg, new THREE.CylinderGeometry(280, 280, 0.6, 56), glacialMat, false, true);
  kFloor.position.y = -0.32;
  envKashmir.add(kFloor);

  for (const [px, pz, rad, h] of [
    [-72, -118, 34, 52],
    [-26, -132, 42, 66],
    [22, -124, 38, 58],
    [68, -114, 34, 48],
    [-112, -88, 32, 44],
    [110, -84, 32, 44],
    [-124, -36, 28, 36],
    [124, -32, 28, 36],
    [-4, -158, 52, 74],
  ]) {
    const base = addMesh(reg, new THREE.ConeGeometry(rad, h, 7), rockMat, false, true);
    base.position.set(px, h * 0.44 - 2, pz);
    base.rotation.y = px * 0.1;
    envKashmir.add(base);
    const cap = addMesh(reg, new THREE.ConeGeometry(rad * 0.56, h * 0.48, 7), snowMat, false, true);
    cap.position.set(px, h * 0.72 - 2, pz);
    cap.rotation.y = px * 0.1;
    envKashmir.add(cap);
  }
  const pineGeo = buildLayeredPineGeo();
  reg.geometries.push(pineGeo);
  const pineCount = 136;
  const pineInst = new THREE.InstancedMesh(pineGeo, instTreeMat, pineCount);
  pineInst.name = 'Kashmir_AlpinePines';
  const pRng = mulberry32(1313);
  for (let i = 0; i < pineCount; i++) {
    const a = (i / pineCount) * Math.PI * 2;
    const r = 34 + pRng() * 58;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 20;
    if (z > 28 && Math.abs(x) < 28) continue;
    _dummy.position.set(x, 0, z);
    _dummy.rotation.set(0, pRng() * Math.PI * 2, 0);
    _dummy.scale.setScalar(0.85 + pRng() * 1.15);
    _dummy.updateMatrix();
    pineInst.setMatrixAt(i, _dummy.matrix);
  }
  pineInst.instanceMatrix.needsUpdate = true;
  pineInst.computeBoundingSphere();
  envKashmir.add(pineInst);
  root.add(envKashmir);

  // A2. Arabian Desert Dunes
  const envDesert = new THREE.Group();
  envDesert.name = 'Env_ArabianDesert';
  const sandLightMat = makeMat(reg, '#FFD166', { roughness: 0.78, metalness: 0.04 });
  const sandOchreMat = makeMat(reg, '#DDA15E', { roughness: 0.82, metalness: 0.03 });
  const scrubMat = makeMat(reg, '#8D8E46', { roughness: 0.88, metalness: 0.02 });
  const dFloor = addMesh(reg, new THREE.CylinderGeometry(280, 280, 0.6, 56), sandLightMat, false, true);
  dFloor.position.y = -0.32;
  envDesert.add(dFloor);
  for (const [dx, dz, rx, ry, rz, isLight] of [
    [-58, -96, 54, 13.5, 32, true],
    [28, -112, 68, 17.2, 36, false],
    [88, -68, 46, 11.4, 30, true],
    [-98, -46, 48, 11.0, 32, false],
    [0, -142, 82, 20.5, 42, false],
    [-64, -128, 56, 15.2, 36, true],
    [110, -16, 42, 9.6, 36, false],
  ] as Array<[number, number, number, number, number, boolean]>) {
    const dg = new THREE.SphereGeometry(1, 24, 16);
    dg.scale(rx, ry, rz);
    const dune = addMesh(reg, dg, isLight ? sandLightMat : sandOchreMat, false, true);
    dune.position.set(dx, -2.5, dz);
    envDesert.add(dune);
  }
  const scrubGeo = new THREE.DodecahedronGeometry(0.55, 0);
  reg.geometries.push(scrubGeo);
  const scrubInst = new THREE.InstancedMesh(scrubGeo, scrubMat, 112);
  scrubInst.name = 'Desert_ScrubBushes';
  const scRng = mulberry32(2424);
  for (let i = 0; i < 112; i++) {
    const a = scRng() * Math.PI * 2;
    const r = 28 + scRng() * 68;
    _dummy.position.set(Math.cos(a) * r, 0.22, Math.sin(a) * r - 20);
    _dummy.rotation.set(0, scRng() * Math.PI, 0);
    _dummy.scale.set(0.85 + scRng() * 1.1, 0.42 + scRng() * 0.4, 0.85 + scRng() * 1.1);
    _dummy.updateMatrix();
    scrubInst.setMatrixAt(i, _dummy.matrix);
  }
  scrubInst.instanceMatrix.needsUpdate = true;
  scrubInst.computeBoundingSphere();
  envDesert.add(scrubInst);
  root.add(envDesert);

  // A3. Authentic Bangladeshi Village, Paved Main Road, Varied Houses & VAST Rice Fields!
  const envMymensingh = new THREE.Group();
  envMymensingh.name = 'Env_MymensinghOrchard';
  const mFloor = addMesh(reg, new THREE.CylinderGeometry(285, 285, 0.6, 64), meadowMat, false, true);
  mFloor.position.y = -0.32;
  envMymensingh.add(mFloor);

  // Distant rolling lush green hills
  for (const [hx, hz, rx, ry, rz, isLime] of [
    [-92, -162, 68, 10.2, 34, true],
    [16, -178, 84, 12.6, 38, false],
    [108, -152, 64, 10.0, 32, true],
    [-148, -62, 54, 8.8, 48, false],
    [148, -54, 54, 8.8, 48, false],
  ] as Array<[number, number, number, number, number, boolean]>) {
    const hg = new THREE.SphereGeometry(1, 24, 16);
    hg.scale(rx, ry, rz);
    const hill = addMesh(reg, hg, isLime ? canopyLimeMat : canopyMidMat, false, true);
    hill.position.set(hx, -2.5, hz);
    envMymensingh.add(hill);
  }

  // --- PAVED MAIN ROAD (Paka Rasta) across the front where the varied village houses sit! ---
  const mainRoadGroup = new THREE.Group();
  mainRoadGroup.name = 'Main_PavedRoad';
  const pavedRoad = addMesh(reg, new THREE.PlaneGeometry(250, 8.8), pavedMat, false, true);
  pavedRoad.rotation.x = -Math.PI * 0.5;
  pavedRoad.position.set(0, 0.06, 29.0);
  mainRoadGroup.add(pavedRoad);

  // Roadside utility poles lining the paved main road
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 7.6, 6);
  const armGeo = new THREE.BoxGeometry(1.5, 0.12, 0.12);
  reg.geometries.push(poleGeo, armGeo);
  for (const px of [-78, -54, -30, -8, 14, 38, 62, 86]) {
    const pole = addMesh(reg, poleGeo, roofConcreteMat, true, false, false);
    pole.position.set(px, 3.8, 24.2);
    mainRoadGroup.add(pole);
    const arm = addMesh(reg, armGeo, woodFenceMat, false, false, false);
    arm.position.set(px, 7.25, 24.2);
    mainRoadGroup.add(arm);
  }
  envMymensingh.add(mainRoadGroup);

  // --- EXPANSIVE PATCHWORK RICE FIELDS (LOTS OF THEM at the far end of the dirt road!) ---
  const paddyGroup = new THREE.Group();
  paddyGroup.name = 'Agricultural_RicePaddies';
  const paddyMats = [
    makeMat(reg, '#9CE034', { roughness: 0.88, metalness: 0.02, polygonOffset: true }),
    makeMat(reg, '#78C42E', { roughness: 0.88, metalness: 0.02, polygonOffset: true }),
    makeMat(reg, '#C2DE42', { roughness: 0.88, metalness: 0.02, polygonOffset: true }),
    makeMat(reg, '#60B02E', { roughness: 0.88, metalness: 0.02, polygonOffset: true }),
    makeMat(reg, '#8AD238', { roughness: 0.88, metalness: 0.02, polygonOffset: true }),
  ];
  const bundMat = makeMat(reg, '#947448', { roughness: 0.90, metalness: 0.02 });
  const padRng = mulberry32(4321);

  // Huge sea of patchwork rice paddies starting right where the dirt road ends (z: -59 down to -162!)
  const paddyZones: Array<[number, number, number, number]> = [];
  for (let gx = -126; gx <= 126; gx += 18) {
    for (let gz = -156; gz <= -62; gz += 15) {
      paddyZones.push([gx, gz, 16.9, 13.9]);
    }
  }
  // Flanking lush rice paddies outside the orchard plantations
  for (const sx of [-98, -78, -58, 58, 78, 98]) {
    for (let gz = -48; gz <= 10; gz += 16) {
      // Leave space for the village pond on the right side
      if (sx === 58 && gz > -28 && gz < 8) continue;
      paddyZones.push([sx, gz, 18.6, 14.8]);
    }
  }
  paddyZones.forEach(([px, pz, pw, pd], idx) => {
    const mat = paddyMats[Math.floor(padRng() * paddyMats.length)];
    const patch = addMesh(reg, new THREE.BoxGeometry(pw, 0.08, pd), mat, false, true);
    patch.position.set(px, 0.04, pz);
    paddyGroup.add(patch);
    if (idx % 2 === 0) {
      const bund = addMesh(reg, new THREE.BoxGeometry(pw + 0.4, 0.24, 0.46), bundMat, false, true);
      bund.position.set(px, 0.12, pz + pd * 0.5);
      paddyGroup.add(bund);
    }
  });
  // Neat raised vegetable garden beds tucked beside the village cottages
  for (let vb = 0; vb < 4; vb++) {
    const vegBed = addMesh(reg, new THREE.BoxGeometry(10.5, 0.28, 2.2), soilMat, false, true);
    vegBed.position.set(-55, 0.14, 14 + vb * 2.8);
    paddyGroup.add(vegBed);
    for (let k = 0; k < 6; k++) {
      const mound = addMesh(reg, new THREE.IcosahedronGeometry(0.42, 0), canopyMidMat, false, true);
      mound.scale.set(1.2, 0.58, 1.0);
      mound.position.set(-59.2 + k * 1.65, 0.36, 14 + vb * 2.8);
      paddyGroup.add(mound);
    }
  }
  envMymensingh.add(paddyGroup);

  // --- VARIED RURAL BANGLADESHI HOUSES LINED ALONG THE PAVED MAIN ROAD ---
  const villageGroup = new THREE.Group();
  villageGroup.name = 'Bangladeshi_Village';
  const houseMats = {
    plinthMat: wallMudMat,
    wallWhiteMat,
    wallMintMat,
    wallBlueMat,
    wallPeachMat,
    wallMudMat,
    roofTinSilverMat,
    roofTinRustMat,
    roofThatchMat,
    roofConcreteMat,
    awningRedMat,
    woodDarkMat: stemMat,
    bambooMat,
    trimBlueMat,
    trimGreenMat,
    strawMat,
  };
  const villageSpecs: Array<[number, number, number, BDHouseStyle]> = [
    // Right beside the dirt road / paved road junction!
    [-11.5, 39.5, Math.PI, 'tea-stall'],
    // Row of varied houses stretching WEST along the paved main road
    [-22.5, 41.0, Math.PI, 'tin-silver'],
    [-35.0, 42.0, Math.PI + 0.08, 'pucca-2story'],
    [-48.5, 41.0, Math.PI - 0.06, 'mud-thatch'],
    [-62.0, 41.5, Math.PI + 0.04, 'tin-rust-hip'],
    [-78.0, 41.0, Math.PI, 'courtyard-lshape'],
    // North edge flanking left of Apple Orchard along paved road
    [-58.0, 19.5, 0.05, 'tin-rust-hip'],
    [-72.0, 19.5, -0.06, 'mud-thatch'],
    // Row of varied houses stretching EAST along the paved main road (keeping x: 0..22 low/open for camera sightline!)
    [28.5, 41.5, Math.PI - 0.04, 'mud-thatch'],
    [42.0, 41.5, Math.PI + 0.05, 'pucca-2story'],
    [56.5, 41.0, Math.PI, 'tin-silver'],
    [71.0, 42.0, Math.PI - 0.08, 'tin-rust-hip'],
    [86.0, 41.0, Math.PI, 'tea-stall'],
    // North edge flanking right of Date Farm / pond
    [60.0, 18.5, -0.04, 'tin-silver'],
    [74.0, 19.0, 0.12, 'courtyard-lshape'],
  ];
  villageSpecs.forEach(([hx, hz, rot, style], idx) => {
    const house = buildBangladeshiHouse(reg, style, houseMats, idx);
    house.position.set(hx, 0, hz);
    house.rotation.y = rot;
    villageGroup.add(house);
  });

  // Courtyard haystacks (khorer gada)
  for (const [hx, hz, hs] of [
    [-44, 46, 1.05],
    [-66, 23, 0.92],
    [34, 46, 1.08],
    [67, 23, 0.95],
  ]) {
    const stack = buildHaystack(reg, strawMat, bambooMat, hs);
    stack.position.set(hx, 0, hz);
    villageGroup.add(stack);
  }
  const fenceSegGeo = buildBambooFenceGeo(3.8, 0.98);
  reg.geometries.push(fenceSegGeo);
  for (const [fx, fz, ry] of [
    [-16, 35.8, 0],
    [-28, 35.8, 0],
    [-42, 35.8, 0],
    [35, 35.8, 0],
    [49, 35.8, 0],
    [64, 35.8, 0],
  ] as Array<[number, number, number]>) {
    const bf = addMesh(reg, fenceSegGeo, instTreeMat, true, true, false);
    bf.position.set(fx, 0, fz);
    bf.rotation.y = ry;
    villageGroup.add(bf);
  }
  envMymensingh.add(villageGroup);

  // --- Village Pond (Pukur) with Small Bamboo Jetty (Ghat)! ---
  const pondGroup = new THREE.Group();
  pondGroup.name = 'Village_Pond';
  pondGroup.position.set(60, 0, -10);
  const bankRim = addMesh(reg, new THREE.CylinderGeometry(11.6, 13.0, 0.44, 28), wallMudMat, false, true);
  bankRim.scale.set(1.0, 1.0, 1.38);
  bankRim.position.y = 0.06;
  pondGroup.add(bankRim);
  const pondWater = addMesh(reg, new THREE.CircleGeometry(10.6, 28), pondWaterMat, false, true);
  pondWater.rotation.x = -Math.PI * 0.5;
  pondWater.scale.set(1.0, 1.38, 1.0);
  pondWater.position.y = 0.22;
  pondGroup.add(pondWater);
  const padGeo = new THREE.CircleGeometry(0.65, 10, 0.2, Math.PI * 1.85);
  padGeo.rotateX(-Math.PI * 0.5);
  reg.geometries.push(padGeo);
  for (const [lx, lz, ls] of [
    [3.5, 4.2, 1.0],
    [4.8, 5.1, 0.85],
    [-2.8, -6.5, 1.15],
    [-1.4, -7.8, 0.9],
  ]) {
    const pad = addMesh(reg, padGeo, canopyLimeMat, false, false, false);
    pad.position.set(lx, 0.25, lz);
    pad.scale.setScalar(ls);
    pondGroup.add(pad);
  }
  const ghat = new THREE.Group();
  ghat.position.set(-9.6, 0.0, 2.0);
  for (let p = 0; p < 10; p++) {
    const plank = addMesh(reg, new THREE.BoxGeometry(0.42, 0.08, 2.4), bambooMat, true, true);
    plank.position.set(p * 0.50, 0.62 - p * 0.015, 0);
    ghat.add(plank);
  }
  for (const px of [0.8, 2.8, 4.5]) {
    for (const pz of [-1.1, 1.1]) {
      const post = addMesh(reg, new THREE.CylinderGeometry(0.08, 0.09, 1.65, 6), stemMat, true, true);
      post.position.set(px, 0.52, pz);
      ghat.add(post);
    }
  }
  const railGeo = new THREE.CylinderGeometry(0.05, 0.05, 4.0, 6);
  railGeo.rotateZ(Math.PI * 0.5);
  reg.geometries.push(railGeo);
  for (const pz of [-1.1, 1.1]) {
    const hr = addMesh(reg, railGeo, bambooMat, false, false, false);
    hr.position.set(2.65, 1.24, pz);
    ghat.add(hr);
  }
  pondGroup.add(ghat);
  envMymensingh.add(pondGroup);

  // --- Surrounding Native Bangladeshi Trees ---
  const nativeGroup = new THREE.Group();
  nativeGroup.name = 'Surrounding_NativeTrees';
  const coconutGeo = buildCoconutPalmArchetypeGeo();
  const supariGeo = buildSupariBetelPalmGeo();
  const bananaGeo = buildBananaPlantGeo();
  const bambooGeo = buildBambooGroveGeo();
  const horizonCanopyGeo = buildHorizonCanopyGeo();
  reg.geometries.push(coconutGeo, supariGeo, bananaGeo, bambooGeo, horizonCanopyGeo);

  const nRng = mulberry32(5544);
  const placeRingInstances = (name: string, geo: THREE.BufferGeometry, spots: Array<[number, number, number]>) => {
    const inst = new THREE.InstancedMesh(geo, instTreeMat, spots.length);
    inst.name = name;
    inst.castShadow = true;
    inst.receiveShadow = true;
    spots.forEach(([x, z, s], i) => {
      _dummy.position.set(x, 0, z);
      _dummy.rotation.set(0, nRng() * Math.PI * 2, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    nativeGroup.add(inst);
  };

  const coconutSpots: Array<[number, number, number]> = [];
  const supariSpots: Array<[number, number, number]> = [];
  const bananaSpots: Array<[number, number, number]> = [];
  const bambooSpots: Array<[number, number, number]> = [];
  for (let i = 0; i < 40; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    coconutSpots.push([side * (56 + nRng() * 52), -90 + nRng() * 140, 0.85 + nRng() * 0.48]);
  }
  coconutSpots.push([51, -24, 1.15], [71, -20, 1.05], [70, 2, 1.2], [-28, 46, 1.08], [48, 47, 1.12]);
  for (let i = 0; i < 38; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    supariSpots.push([side * (52 + nRng() * 44), -72 + nRng() * 124, 0.88 + nRng() * 0.44]);
  }
  for (let i = 0; i < 32; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    bananaSpots.push([side * (50 + nRng() * 34), -50 + nRng() * 98, 0.88 + nRng() * 0.45]);
  }
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    bambooSpots.push([side * (66 + nRng() * 44), -100 + nRng() * 150, 0.92 + nRng() * 0.48]);
  }
  placeRingInstances('Native_CoconutPalms', coconutGeo, coconutSpots);
  placeRingInstances('Native_SupariPalms', supariGeo, supariSpots);
  placeRingInstances('Native_BananaPlants', bananaGeo, bananaSpots);
  placeRingInstances('Native_BambooGroves', bambooGeo, bambooSpots);

  // Distant misty horizon tree line encircling the vast rice fields!
  const horizonCount = 112;
  const hInst = new THREE.InstancedMesh(horizonCanopyGeo, instTreeMat, horizonCount);
  hInst.name = 'Horizon_TreeLine';
  for (let i = 0; i < horizonCount; i++) {
    const a = (i / horizonCount) * Math.PI * 2;
    const r = 152 + nRng() * 24;
    _dummy.position.set(Math.cos(a) * r, 3.8 + nRng() * 2.4, Math.sin(a) * r - 34);
    _dummy.rotation.set(0, nRng() * Math.PI * 2, 0);
    _dummy.scale.set(5.0 + nRng() * 3.0, 4.2 + nRng() * 2.6, 5.0 + nRng() * 3.0);
    _dummy.updateMatrix();
    hInst.setMatrixAt(i, _dummy.matrix);
  }
  hInst.instanceMatrix.needsUpdate = true;
  hInst.computeBoundingSphere();
  nativeGroup.add(hInst);
  envMymensingh.add(nativeGroup);
  root.add(envMymensingh);

  // ============================================================================
  // B. FLUFFY WHITE CLOUDS
  // ============================================================================
  const cloudsGroup = new THREE.Group();
  cloudsGroup.name = 'AppleDate_Clouds';
  const cloudItems: Array<{ grp: THREE.Group; baseX: number; speed: number }> = [];
  for (const [idx, [cx, cy, cz, sc]] of [
    [0, [-78, 36, -124, 1.95]],
    [1, [20, 46, -148, 2.25]],
    [2, [86, 34, -108, 1.75]],
    [3, [-30, 30, -90, 1.55]],
    [4, [48, 44, -166, 2.35]],
    [5, [-104, 32, -74, 1.65]],
  ] as Array<[number, [number, number, number, number]]>) {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    for (const [px, py, pz, r] of [
      [0, 0, 0, 3.2],
      [-2.8, -0.5, 0.4, 2.2],
      [2.9, -0.4, -0.2, 2.5],
      [1.2, 0.9, 0.3, 2.1],
      [-1.4, 0.8, -0.2, 1.9],
    ]) {
      const m = addMesh(reg, lobeGeo, cloudMat, false, false, false);
      m.position.set(px, py, pz);
      m.scale.set(r * 1.15, r * 0.72, r * 0.88);
      cg.add(m);
    }
    cloudsGroup.add(cg);
    cloudItems.push({ grp: cg, baseX: cx, speed: 0.42 + idx * 0.10 });
  }
  root.add(cloudsGroup);

  // ============================================================================
  // C. HERO FOCUS 1: Close-Up Fruits Showcase
  // ============================================================================
  const fruitsStage = new THREE.Group();
  fruitsStage.name = 'Focus_CloseUpFruits';
  const pedestal = addMesh(reg, new THREE.CylinderGeometry(1.65, 1.78, 0.16, 32), mulchMat, false, true);
  pedestal.position.set(0, 0.08, 0);
  fruitsStage.add(pedestal);
  for (const [ax, ay, az, sc, ry] of [
    [-0.58, 0.62, 0.28, 3.1, -0.25],
    [-0.08, 0.56, -0.18, 2.75, 0.65],
    [-0.95, 0.52, -0.34, 2.55, 1.15],
  ]) {
    const a = buildHeroApple(reg, appleGeo, leafGeo, appleMat, stemMat, leafMat, sc);
    a.position.set(ax, ay, az);
    a.rotation.set(0.08, ry, -0.06);
    fruitsStage.add(a);
  }
  const dateShowcase = buildDateBunch(reg, dateGeo, stalkMat, dateGoldMat, dateAmberMat, capMat, 2.65, 801);
  dateShowcase.position.set(0.66, 1.48, 0.05);
  dateShowcase.rotation.y = -0.38;
  fruitsStage.add(dateShowcase);
  root.add(fruitsStage);

  // ============================================================================
  // D. ULTRA-DETAILED HERO TREES (Reference photos image_a0ce7c13 & image_ed83490b!)
  // ============================================================================
  const heroTreesGroup = new THREE.Group();
  heroTreesGroup.name = 'HeroTrees_Pair';

  const heroAppleGeo = buildUniqueAppleTreeGeo(101, {
    heightScale: 1.08,
    trunkThick: 1.08,
    branchSpread: 1.18,
    appleCount: 112,
    leafSprigs: 72,
    showGraftTape: true,
  });
  reg.geometries.push(heroAppleGeo);
  const heroApplePivot = new THREE.Group();
  heroApplePivot.name = 'HeroAppleTree_101';
  heroApplePivot.add(addMesh(reg, heroAppleGeo, instTreeMat, true, true, false));
  heroTreesGroup.add(heroApplePivot);

  const heroDateGeo = buildUniqueDatePalmGeo(202, {
    height: 6.2,
    trunkThick: 1.12,
    leanX: 0.28,
    leanZ: 0.14,
    frondCount: 26,
    bunchCount: 16,
    datesPerBunch: 30,
  });
  reg.geometries.push(heroDateGeo);
  const heroDatePivot = new THREE.Group();
  heroDatePivot.name = 'HeroDatePalm_202';
  heroDatePivot.add(addMesh(reg, heroDateGeo, instTreeMat, true, true, false));
  heroTreesGroup.add(heroDatePivot);

  const wiltedSaplings = buildWiltedSaplings(reg);
  heroTreesGroup.add(wiltedSaplings);

  const mulchGeo = new THREE.CylinderGeometry(1.12, 1.24, 0.06, 20);
  reg.geometries.push(mulchGeo);
  const heroAppleMulch = addMesh(reg, mulchGeo, mulchMat, false, true, false);
  const heroDateMulch = addMesh(reg, mulchGeo, sandyBasinMat, false, true, false);
  heroTreesGroup.add(heroAppleMulch, heroDateMulch);
  root.add(heroTreesGroup);

  // ============================================================================
  // E. DENSE SPLIT FARM WITH 8 UNIQUE APPLE & 8 UNIQUE DATE PALM ARCHETYPES!
  // ============================================================================
  const fullFarmGroup = new THREE.Group();
  fullFarmGroup.name = 'FullFarm_Orchard';

  // E1. THINNER Winding Central Dirt Road (3.4m wide!) connecting Paved Main Road (z=+29) -> Rice Fields (z=-60)!
  const centralRoadGroup = new THREE.Group();
  centralRoadGroup.name = 'Central_DirtRoad';
  const roadZStart = 26;
  const roadZEnd = -62;
  const roadSegs = 40;
  const roadWidth = 3.4;
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIdx: number[] = [];
  for (let i = 0; i <= roadSegs; i++) {
    const t = i / roadSegs;
    const z = THREE.MathUtils.lerp(roadZStart, roadZEnd, t);
    const cx = roadCenterX(z);
    roadVerts.push(cx - roadWidth * 0.5, 0.055, z, cx + roadWidth * 0.5, 0.055, z);
    roadUvs.push(0, t, 1, t);
    if (i < roadSegs) {
      const a = i * 2;
      roadIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIdx);
  roadGeo.computeVertexNormals();
  centralRoadGroup.add(addMesh(reg, roadGeo, roadMat, false, true));

  // Low bamboo fences lining both sides of the thin dirt road (stopping before rice fields!)
  const roadFenceGeo = buildBambooFenceGeo(4.4, 0.90);
  reg.geometries.push(roadFenceGeo);
  for (let z = 20; z >= -52; z -= 4.8) {
    const cx = roadCenterX(z);
    const dx = roadCenterX(z - 1) - roadCenterX(z + 1);
    const ang = Math.atan2(dx, -2) + Math.PI * 0.5;
    for (const side of [-1, 1] as const) {
      const rf = addMesh(reg, roadFenceGeo, instTreeMat, true, true, false);
      rf.position.set(cx + side * (roadWidth * 0.5 + 0.55), 0, z);
      rf.rotation.y = ang;
      centralRoadGroup.add(rf);
    }
  }

  // Wooden directional signposts near paved road junction
  const addSignpost = (x: number, z: number, arrowDir: 1 | -1, accentMat: THREE.Material) => {
    const sg = new THREE.Group();
    sg.position.set(x, 0, z);
    const post = addMesh(reg, new THREE.BoxGeometry(0.18, 2.25, 0.18), woodFenceMat, true, true);
    post.position.y = 1.125;
    sg.add(post);
    const board = addMesh(reg, new THREE.BoxGeometry(1.75, 0.48, 0.12), wallWhiteMat, true, true);
    board.position.set(arrowDir * 0.55, 1.85, 0);
    sg.add(board);
    const tip = addMesh(reg, new THREE.ConeGeometry(0.30, 0.44, 3), accentMat, true, true);
    tip.rotation.z = arrowDir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    tip.position.set(arrowDir * 1.62, 1.85, 0);
    sg.add(tip);
    const badge = addMesh(reg, new THREE.SphereGeometry(0.16, 12, 10), accentMat, false, false);
    badge.position.set(arrowDir * 0.34, 1.85, 0.08);
    sg.add(badge);
    centralRoadGroup.add(sg);
  };
  addSignpost(roadCenterX(20) - 2.35, 20, -1, signRedMat);
  addSignpost(roadCenterX(20) + 2.35, 20, 1, signGoldMat);
  fullFarmGroup.add(centralRoadGroup);

  // Bangladeshi farmer standing near entrance of thin dirt road
  const farmer = buildBangladeshiFarmer(reg);
  farmer.group.position.set(roadCenterX(16) + 0.35, 0.06, 16);
  farmer.group.rotation.y = Math.PI * 0.12;
  fullFarmGroup.add(farmer.group);

  // Build 8 genuinely DISTINCT Apple Tree archetypes (varying height, trunk thickness, canopy & apple load!)
  const appleArchetypes = [
    { h: 0.80, t: 0.78, s: 0.88, apples: 22, sprigs: 36, tape: false },  // Young light-bearing
    { h: 0.96, t: 0.95, s: 1.02, apples: 54, sprigs: 46, tape: true },   // Medium balanced
    { h: 1.18, t: 1.24, s: 1.18, apples: 96, sprigs: 58, tape: true },   // Tall heavy harvest!
    { h: 0.88, t: 1.16, s: 1.08, apples: 74, sprigs: 52, tape: false },  // Short thick lush
    { h: 1.26, t: 0.92, s: 1.06, apples: 40, sprigs: 44, tape: true },   // Tall slender
    { h: 1.04, t: 1.12, s: 1.22, apples: 88, sprigs: 56, tape: false },  // Wide spreading loaded
    { h: 0.86, t: 0.86, s: 0.94, apples: 16, sprigs: 34, tape: true },   // Sparse early tree
    { h: 1.12, t: 1.06, s: 1.14, apples: 68, sprigs: 50, tape: false },  // Tall balanced rich
  ].map((spec, idx) => {
    const g = buildUniqueAppleTreeGeo(300 + idx * 17, {
      heightScale: spec.h,
      trunkThick: spec.t,
      branchSpread: spec.s,
      appleCount: spec.apples,
      leafSprigs: spec.sprigs,
      showGraftTape: spec.tape,
    });
    reg.geometries.push(g);
    return g;
  });

  // Build 8 genuinely DISTINCT Saudi Date Palm archetypes (varying height, thickness, fronds & date bunch load!)
  const dateArchetypes = [
    { h: 4.5, t: 0.84, lx: 0.25, lz: 0.1, f: 18, b: 6, d: 22 },   // Shorter younger, fewer dates
    { h: 5.8, t: 1.08, lx: -0.35, lz: 0.15, f: 22, b: 12, d: 26 },// Classic medium-full
    { h: 7.4, t: 1.24, lx: 0.48, lz: -0.18, f: 24, b: 16, d: 28 },// Towering loaded champion!
    { h: 5.2, t: 1.28, lx: 0.12, lz: 0.22, f: 22, b: 14, d: 26 }, // Stocky thick crown
    { h: 6.8, t: 0.90, lx: -0.52, lz: -0.12, f: 20, b: 8, d: 24 },// Tall slender leaning
    { h: 6.2, t: 1.12, lx: 0.32, lz: 0.28, f: 24, b: 15, d: 28 }, // Dense heavy harvest
    { h: 4.8, t: 0.98, lx: -0.18, lz: -0.24, f: 18, b: 5, d: 20 },// Light-bearing palm
    { h: 7.9, t: 1.04, lx: 0.62, lz: 0.10, f: 22, b: 11, d: 25 }, // Extra-tall graceful
  ].map((spec, idx) => {
    const g = buildUniqueDatePalmGeo(600 + idx * 23, {
      height: spec.h,
      trunkThick: spec.t,
      leanX: spec.lx,
      leanZ: spec.lz,
      frondCount: spec.f,
      bunchCount: spec.b,
      datesPerBunch: spec.d,
    });
    reg.geometries.push(g);
    return g;
  });

  // E2. LEFT PLANTATION: DENSE 8-Row Apple Orchard (96 Unique Apple Trees!)
  const appleOrchardGroup = new THREE.Group();
  appleOrchardGroup.name = 'Plantation_AppleOrchard';
  const appleRowXs = [-5.8, -11.4, -17.0, -22.6, -28.2, -33.8, -39.4, -45.0];
  const bedShape = new THREE.Shape();
  bedShape.moveTo(-1.32, 0);
  bedShape.lineTo(-1.08, 0.34);
  bedShape.lineTo(1.08, 0.34);
  bedShape.lineTo(1.32, 0);
  bedShape.closePath();
  const bedGeo = new THREE.ExtrudeGeometry(bedShape, {
    depth: 78,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  bedGeo.translate(0, 0, -39);
  reg.geometries.push(bedGeo);
  const channelGeo = new THREE.PlaneGeometry(1.75, 78);
  channelGeo.rotateX(-Math.PI * 0.5);
  reg.geometries.push(channelGeo);

  appleRowXs.forEach((rx, idx) => {
    const bed = addMesh(reg, bedGeo, soilMat, false, true, false);
    bed.name = `BedSoil_${idx}`;
    bed.position.set(rx, 0.02, -18);
    appleOrchardGroup.add(bed);
    if (idx < appleRowXs.length - 1) {
      const ch = addMesh(reg, channelGeo, waterChannelMat, false, true, false);
      ch.position.set(rx - 2.8, 0.09, -18);
      appleOrchardGroup.add(ch);
    }
  });

  const oRng = mulberry32(6060);
  const appleZRows = [-54, -47, -40, -33, -26, -19, -12, -5, 2, 9, 16];
  const appleBuckets: Array<Array<[number, number, number, number, number]>> = appleArchetypes.map(() => []);
  const allAppleMulch: Array<[number, number]> = [];
  for (const rx of appleRowXs) {
    for (const rz of appleZRows) {
      if (rx === -5.8 && rz === 9) continue; // Reserve front hero grafted apple tree!
      const archIdx = Math.floor(oRng() * appleArchetypes.length);
      appleBuckets[archIdx].push([
        rx + (oRng() - 0.5) * 0.45,
        rz + (oRng() - 0.5) * 0.45,
        0.90 + oRng() * 0.24,
        0.88 + oRng() * 0.28,
        oRng() * Math.PI * 2,
      ]);
      allAppleMulch.push([rx, rz]);
    }
  }
  appleBuckets.forEach((items, idx) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(appleArchetypes[idx], instTreeMat, items.length);
    inst.name = `Orchard_AppleTrees_V${idx}`;
    inst.castShadow = true;
    inst.receiveShadow = true;
    items.forEach(([x, z, sxz, sy, ry], i) => {
      _dummy.position.set(x, 0.34, z);
      _dummy.rotation.set(0, ry, 0);
      _dummy.scale.set(sxz, sy, sxz);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    appleOrchardGroup.add(inst);
  });

  const appleMulchInst = new THREE.InstancedMesh(mulchGeo, mulchMat, allAppleMulch.length);
  appleMulchInst.name = 'Orchard_AppleMulchRings';
  appleMulchInst.receiveShadow = true;
  allAppleMulch.forEach(([x, z], i) => {
    _dummy.position.set(x, 0.35, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(0.86);
    _dummy.updateMatrix();
    appleMulchInst.setMatrixAt(i, _dummy.matrix);
  });
  appleMulchInst.instanceMatrix.needsUpdate = true;
  appleMulchInst.computeBoundingSphere();
  appleOrchardGroup.add(appleMulchInst);
  fullFarmGroup.add(appleOrchardGroup);

  // E3. RIGHT PLANTATION: DENSE 8-Row Saudi Date Farm (87 Unique Date Palms!)
  const dateFarmGroup = new THREE.Group();
  dateFarmGroup.name = 'Plantation_DateFarm';
  const dateRowXs = [5.8, 11.4, 17.0, 22.6, 28.2, 33.8, 39.4, 45.0];
  const dateApron = addMesh(reg, new THREE.BoxGeometry(44.5, 0.06, 80), dateGroundMat, false, true);
  dateApron.position.set(25.4, 0.03, -18);
  dateFarmGroup.add(dateApron);

  const oasisLineGeo = new THREE.PlaneGeometry(0.88, 76);
  oasisLineGeo.rotateX(-Math.PI * 0.5);
  reg.geometries.push(oasisLineGeo);
  for (const rx of dateRowXs) {
    const line = addMesh(reg, oasisLineGeo, waterChannelMat, false, true, false);
    line.position.set(rx + 1.85, 0.085, -18);
    dateFarmGroup.add(line);
  }

  const dateZRows = [-54, -47, -40, -33, -26, -19, -12, -5, 2, 9, 16];
  const dateBuckets: Array<Array<[number, number, number, number, number]>> = dateArchetypes.map(() => []);
  const allDateBasins: Array<[number, number]> = [[5.8, 9]];
  for (const rx of dateRowXs) {
    for (const rz of dateZRows) {
      if (rx === 5.8 && rz === 9) continue; // Reserve front hero date palm!
      const archIdx = Math.floor(oRng() * dateArchetypes.length);
      dateBuckets[archIdx].push([
        rx + (oRng() - 0.5) * 0.42,
        rz + (oRng() - 0.5) * 0.42,
        0.90 + oRng() * 0.24,
        0.86 + oRng() * 0.30,
        oRng() * Math.PI * 2,
      ]);
      allDateBasins.push([rx, rz]);
    }
  }
  dateBuckets.forEach((items, idx) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(dateArchetypes[idx], instTreeMat, items.length);
    inst.name = `Orchard_DatePalms_V${idx}`;
    inst.castShadow = true;
    inst.receiveShadow = true;
    items.forEach(([x, z, sxz, sy, ry], i) => {
      _dummy.position.set(x, 0.06, z);
      _dummy.rotation.set(0, ry, 0);
      _dummy.scale.set(sxz, sy, sxz);
      _dummy.updateMatrix();
      inst.setMatrixAt(i, _dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    dateFarmGroup.add(inst);
  });

  const basinGeo = new THREE.TorusGeometry(1.55, 0.22, 6, 16);
  basinGeo.rotateX(Math.PI * 0.5);
  reg.geometries.push(basinGeo);
  const basinInst = new THREE.InstancedMesh(basinGeo, sandyBasinMat, allDateBasins.length);
  basinInst.name = 'Orchard_DateBasins';
  basinInst.receiveShadow = true;
  allDateBasins.forEach(([x, z], i) => {
    _dummy.position.set(x, 0.14, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1.0);
    _dummy.updateMatrix();
    basinInst.setMatrixAt(i, _dummy.matrix);
  });
  basinInst.instanceMatrix.needsUpdate = true;
  basinInst.computeBoundingSphere();
  dateFarmGroup.add(basinInst);
  fullFarmGroup.add(dateFarmGroup);

  root.add(fullFarmGroup);

  // ============================================================================
  // F. WEATHER FX
  // ============================================================================
  const rainCount = 340;
  const rainGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.8, 4);
  const rainMat = new THREE.MeshBasicMaterial({ color: '#D8F2FF', transparent: true, opacity: 0.48, depthWrite: false });
  reg.geometries.push(rainGeo);
  reg.materials.push(rainMat);
  const rainInst = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainInst.name = 'Weather_MonsoonRain';
  rainInst.frustumCulled = false;
  const rRng = mulberry32(9191);
  const rainSeeds = Array.from({ length: rainCount }, () => ({
    x: (rRng() - 0.5) * 95,
    y: rRng() * 34,
    z: (rRng() - 0.5) * 95 - 10,
    spd: 15 + rRng() * 6,
  }));
  root.add(rainInst);

  const heatCount = 110;
  const heatGeo = new THREE.SphereGeometry(0.11, 6, 6);
  const heatMat = new THREE.MeshBasicMaterial({ color: '#FFE58A', transparent: true, opacity: 0.34, depthWrite: false });
  reg.geometries.push(heatGeo);
  reg.materials.push(heatMat);
  const heatInst = new THREE.InstancedMesh(heatGeo, heatMat, heatCount);
  heatInst.name = 'Weather_HeatShimmer';
  heatInst.frustumCulled = false;
  const hRng = mulberry32(3131);
  const heatSeeds = Array.from({ length: heatCount }, () => ({
    x: (hRng() - 0.5) * 84,
    y: hRng() * 11,
    z: (hRng() - 0.5) * 84 - 10,
    spd: 0.8 + hRng() * 1.1,
    ph: hRng() * Math.PI * 2,
  }));
  root.add(heatInst);

  // ============================================================================
  // Dynamic Biome Visibility, Split Layout Positioning & Weather Logic
  // ============================================================================
  const applyBiomeAndFocus = (focus: AppleDateFocusId, env: AppleDateEnvId) => {
    const isBD = env === 'mymensingh';
    const isKashmir = env === 'kashmir';
    const isDesert = env === 'desert';

    envKashmir.visible = isKashmir;
    envDesert.visible = isDesert;
    envMymensingh.visible = isBD;

    fruitsStage.visible = focus === 'fruits';
    heroTreesGroup.visible = focus === 'trees' || focus === 'farm';
    fullFarmGroup.visible = focus === 'farm';

    centralRoadGroup.visible = isBD;
    appleOrchardGroup.visible = isBD || isKashmir;
    dateFarmGroup.visible = isBD || isDesert;

    // Center the active single plantation cleanly in Kashmir / Desert modes!
    appleOrchardGroup.position.x = isKashmir ? 25.4 : 0;
    dateFarmGroup.position.x = isDesert ? -25.4 : 0;

    heroApplePivot.visible = isBD || isKashmir;
    heroAppleMulch.visible = isBD || isKashmir;
    heroDatePivot.visible = isBD || isDesert;
    heroDateMulch.visible = isBD || isDesert;

    if (focus === 'trees') {
      if (isBD) {
        heroApplePivot.position.set(-2.9, 0.0, 0.0);
        heroAppleMulch.position.set(-2.9, 0.02, 0.0);
        heroDatePivot.position.set(2.9, 0.0, 0.0);
        heroDateMulch.position.set(2.9, 0.02, 0.0);
      } else if (isKashmir) {
        heroApplePivot.position.set(0.0, 0.0, 0.0);
        heroAppleMulch.position.set(0.0, 0.02, 0.0);
      } else {
        heroDatePivot.position.set(0.0, 0.0, 0.0);
        heroDateMulch.position.set(0.0, 0.02, 0.0);
      }
      wiltedSaplings.position.set(0.0, 0.0, 0.0);
    } else if (focus === 'farm') {
      const appleHeroX = isKashmir ? -5.8 + 25.4 : -5.8;
      const dateHeroX = isDesert ? 5.8 - 25.4 : 5.8;
      heroApplePivot.position.set(appleHeroX, 0.34, 9.0);
      heroAppleMulch.position.set(appleHeroX, 0.35, 9.0);
      heroDatePivot.position.set(dateHeroX, 0.06, 9.0);
      heroDateMulch.position.set(dateHeroX, 0.07, 9.0);
      wiltedSaplings.position.set(isBD ? roadCenterX(18) - 1.1 : 0.0, 0.0, 14.0);
    }
    farmer.group.visible = config.showFarmer && isBD;
  };

  const applyWeather = (weather: AppleDateWeatherId) => {
    const w =
      APPLE_DATE_WEATHER_OPTIONS.find((x) => x.id === weather) ??
      APPLE_DATE_WEATHER_OPTIONS[0];
    sky.uniforms.uTop.value.set(w.skyTopHex);
    sky.uniforms.uMid.value.set(w.skyMidHex);
    sky.uniforms.uHorizon.value.set(w.skyHorizonHex);
    sky.sunDisc.visible = weather !== 'monsoon';
    if (weather === 'golden-hour') {
      sky.sunDisc.position.set(-106, 28, -205);
      (sky.sunDisc.material as THREE.MeshBasicMaterial).color.set('#FFD166');
    } else {
      sky.sunDisc.position.set(-78, 92, -205);
      (sky.sunDisc.material as THREE.MeshBasicMaterial).color.set('#FFF3B0');
    }
    rainInst.visible = weather === 'monsoon';
    heatInst.visible = weather === 'heatwave';

    soilMat.roughness = weather === 'monsoon' ? 0.24 : 0.88;
    soilMat.metalness = weather === 'monsoon' ? 0.14 : 0.03;
    roadMat.roughness = weather === 'monsoon' ? 0.32 : 0.88;
    roadMat.metalness = weather === 'monsoon' ? 0.10 : 0.02;
    pavedMat.roughness = weather === 'monsoon' ? 0.26 : 0.82;
    pavedMat.metalness = weather === 'monsoon' ? 0.14 : 0.04;
  };

  const applyConfig = (next: AppleDateFarmConfig) => {
    config = { ...next };
    applyBiomeAndFocus(next.focus, next.environment);
    applyWeather(next.weather);
    cloudsGroup.visible = next.showClouds;
    wiltedSaplings.visible = next.wiltedSaplings;
  };

  applyConfig(initialConfig);

  const update = (elapsed: number, _delta: number) => {
    const breeze = config.weather === 'monsoon' ? config.breezeStrength * 1.45 : config.breezeStrength;
    heroApplePivot.rotation.z = Math.sin(elapsed * 0.85) * 0.018 * breeze;
    heroApplePivot.rotation.x = Math.cos(elapsed * 0.7) * 0.012 * breeze;
    heroDatePivot.rotation.z = Math.sin(elapsed * 0.72 + 0.8) * 0.026 * breeze;
    heroDatePivot.rotation.x = Math.cos(elapsed * 0.56 + 0.4) * 0.018 * breeze;

    farmer.rightArm.rotation.set(-0.92 + Math.sin(elapsed * 1.1) * 0.14, 0, -0.18);
    farmer.headPivot.rotation.set(-0.05, Math.sin(elapsed * 0.55) * 0.12, 0);
    pondWaterMat.roughness = 0.14 + Math.sin(elapsed * 1.2) * 0.03;

    if (cloudsGroup.visible) {
      cloudItems.forEach((c) => {
        const span = 240;
        c.grp.position.x = ((c.baseX + elapsed * c.speed + span * 0.5) % span) - span * 0.5;
      });
    }
    if (rainInst.visible) {
      for (let i = 0; i < rainCount; i++) {
        const sd = rainSeeds[i];
        const y = 34 - ((elapsed * sd.spd + sd.y) % 34);
        const x = sd.x - (34 - y) * 0.16;
        _dummy.position.set(x, y, sd.z);
        _dummy.rotation.set(0, 0, -0.16);
        _dummy.scale.setScalar(1.0);
        _dummy.updateMatrix();
        rainInst.setMatrixAt(i, _dummy.matrix);
      }
      rainInst.instanceMatrix.needsUpdate = true;
    }
    if (heatInst.visible) {
      for (let i = 0; i < heatCount; i++) {
        const sd = heatSeeds[i];
        const y = (elapsed * sd.spd + sd.y) % 11;
        _dummy.position.set(
          sd.x + Math.sin(elapsed * 1.4 + sd.ph) * 0.35,
          y,
          sd.z + Math.cos(elapsed * 1.1 + sd.ph) * 0.35
        );
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(Math.max(0.01, Math.sin((y / 11) * Math.PI) * 1.15));
        _dummy.updateMatrix();
        heatInst.setMatrixAt(i, _dummy.matrix);
      }
      heatInst.instanceMatrix.needsUpdate = true;
    }
  };

  update(0, 0);

  return {
    root,
    applyConfig,
    update,
    setExportPBRMode(_enabled: boolean) {
      // Pure matte-satin PBR MeshStandardMaterial already!
    },
    dispose() {
      sky.dispose();
      reg.geometries.forEach((g) => g.dispose());
      reg.materials.forEach((m) => m.dispose());
      reg.textures.forEach((t) => t.dispose());
    },
  };
}
