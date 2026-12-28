import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  DRAGON_FARM_MOOD_OPTIONS,
  type DragonFarmConfig,
  type DragonFarmMoodId,
  type DragonFarmShadingMode,
} from '../types/studio';

// ============================================================================
// Deterministic seeded PRNG for reproducible plantation layout & textures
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

// ============================================================================
// Smooth 3D flat-vector shading material pair (Cinema 4D / Blender matte style)
// Zero black outlines, zero harsh plastic specular glare!
// ============================================================================
function createFlatCelRamp(): THREE.DataTexture {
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

interface MaterialPair {
  toon: THREE.MeshToonMaterial;
  pbr: THREE.MeshStandardMaterial;
}

interface FarmRegistry {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  pairs: Array<{ mesh: THREE.Mesh; pair: MaterialPair }>;
  ramp: THREE.DataTexture;
  shadingMode: DragonFarmShadingMode;
}

function makePair(
  reg: FarmRegistry,
  color: string | number,
  opts: {
    map?: THREE.Texture | null;
    roughness?: number;
    metalness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    side?: THREE.Side;
    transparent?: boolean;
    opacity?: number;
    vertexColors?: boolean;
    polygonOffset?: boolean;
  } = {}
): MaterialPair {
  const baseColor = opts.map || opts.vertexColors ? 0xffffff : color;
  const toon = new THREE.MeshToonMaterial({
    color: baseColor,
    map: opts.map ?? null,
    gradientMap: reg.ramp,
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
  const pbr = new THREE.MeshStandardMaterial({
    color: baseColor,
    map: opts.map ?? null,
    vertexColors: opts.vertexColors ?? false,
    roughness: opts.roughness ?? 0.86,
    metalness: opts.metalness ?? 0.02,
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
  reg.materials.push(toon, pbr);
  return { toon, pbr };
}

function addMesh(
  reg: FarmRegistry,
  geo: THREE.BufferGeometry,
  pair: MaterialPair,
  castShadow = true,
  receiveShadow = true,
  trackGeo = true
): THREE.Mesh {
  if (trackGeo) reg.geometries.push(geo);
  const mesh = new THREE.Mesh(
    geo,
    reg.shadingMode === 'flat-cel' ? pair.toon : pair.pbr
  );
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  reg.pairs.push({ mesh, pair });
  return mesh;
}

function addInstanced(
  reg: FarmRegistry,
  geo: THREE.BufferGeometry,
  pair: MaterialPair,
  count: number,
  name: string,
  castShadow = false,
  receiveShadow = true
): THREE.InstancedMesh {
  reg.geometries.push(geo);
  const mesh = new THREE.InstancedMesh(
    geo,
    reg.shadingMode === 'flat-cel' ? pair.toon : pair.pbr,
    count
  );
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  // InstancedMesh extends Mesh so shading mode swap works seamlessly
  reg.pairs.push({ mesh, pair });
  return mesh;
}

// ============================================================================
// Procedural Matte Textures (Headless-safe for npx tsx verification!)
// ============================================================================
function createSoilBedTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#6B462D';
  ctx.fillRect(0, 0, 512, 512);

  // Rich carved tilled furrow ridges & dark moisture troughs
  for (let i = 0; i < 10; i++) {
    const x = i * 51.2;
    const g = ctx.createLinearGradient(x, 0, x + 51.2, 0);
    g.addColorStop(0.0, 'rgba(46, 26, 15, 0.48)');
    g.addColorStop(0.28, 'rgba(92, 58, 36, 0.16)');
    g.addColorStop(0.5, 'rgba(156, 108, 72, 0.28)');
    g.addColorStop(0.72, 'rgba(92, 58, 36, 0.16)');
    g.addColorStop(1.0, 'rgba(46, 26, 15, 0.48)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 51.2, 512);
  }

  // Organic clods, dry crumbs, tiny pebbles & straw flecks
  const rng = mulberry32(41);
  for (let i = 0; i < 360; i++) {
    const roll = rng();
    if (roll < 0.42) ctx.fillStyle = 'rgba(164, 118, 82, 0.24)';
    else if (roll < 0.85) ctx.fillStyle = 'rgba(48, 28, 16, 0.28)';
    else ctx.fillStyle = 'rgba(202, 168, 92, 0.26)';
    ctx.beginPath();
    ctx.ellipse(
      rng() * 512,
      rng() * 512,
      2 + rng() * 9,
      1.5 + rng() * 4.5,
      rng() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  return tex;
}

function createFarmlandGroundTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#5B7D48';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle patchwork rural Bengal meadow bands
  const rng = mulberry32(312);
  for (let i = 0; i < 38; i++) {
    const px = rng() * 512;
    const py = rng() * 512;
    const rw = 48 + rng() * 140;
    const rh = 30 + rng() * 100;
    ctx.fillStyle =
      rng() > 0.5 ? 'rgba(72, 110, 58, 0.24)' : 'rgba(116, 146, 76, 0.18)';
    ctx.fillRect(px - rw * 0.5, py - rh * 0.5, rw, rh);
  }
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle =
      rng() > 0.45 ? 'rgba(138, 166, 92, 0.18)' : 'rgba(54, 82, 44, 0.22)';
    ctx.fillRect(rng() * 512, rng() * 512, 2 + rng() * 4, 8 + rng() * 12);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  return tex;
}

function createStrawTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#C9A258';
  ctx.fillRect(0, 0, 256, 256);
  const rng = mulberry32(808);
  for (let i = 0; i < 360; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const len = 12 + rng() * 28;
    const ang = rng() * Math.PI;
    ctx.strokeStyle =
      rng() > 0.48
        ? 'rgba(232, 198, 120, 0.65)'
        : 'rgba(148, 108, 48, 0.55)';
    ctx.lineWidth = 1.5 + rng() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(ang) * len * 0.5, y - Math.sin(ang) * len * 0.5);
    ctx.lineTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createGamchaTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#D93832';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#F7EFE0';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i + 10, 256, 14);
    ctx.fillRect(0, i + 30, 256, 6);
    ctx.fillRect(i + 10, 0, 14, 256);
    ctx.fillRect(i + 30, 0, 6, 256);
  }
  ctx.fillStyle = 'rgba(30, 108, 62, 0.85)';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i + 44, 256, 8);
    ctx.fillRect(i + 44, 0, 8, 256);
  }
  ctx.fillStyle = 'rgba(156, 26, 24, 0.45)';
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.fillRect(x + 44, y + 44, 8, 8);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.2, 2.8);
  return tex;
}

function createLungiTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#2B4A6F';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(22, 134, 132, 0.72)';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i, 256, 22);
    ctx.fillRect(i, 0, 22, 256);
  }
  ctx.fillStyle = '#E5DFD0';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i + 42, 256, 4);
    ctx.fillRect(i + 42, 0, 4, 256);
  }
  ctx.fillStyle = '#182840';
  for (let i = 0; i < 256; i += 64) {
    ctx.fillRect(0, i + 54, 256, 8);
    ctx.fillRect(i + 54, 0, 8, 256);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 1.5);
  return tex;
}

function createConcreteTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#A1A7B2');
  g.addColorStop(0.58, '#8E94A0');
  g.addColorStop(0.86, '#76736E');
  g.addColorStop(1.0, '#5E5649');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  const rng = mulberry32(93);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle =
      rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(38,42,50,0.09)';
    ctx.fillRect(rng() * 256, rng() * 512, 3 + rng() * 14, 2 + rng() * 7);
  }
  // Faint greenish moss/damp streaks near bottom of post
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = 'rgba(66, 88, 52, 0.16)';
    ctx.fillRect(rng() * 256, 360 + rng() * 150, 6 + rng() * 12, 14 + rng() * 44);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCactusWaxTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, '#4FA84F');
  g.addColorStop(0.25, '#337E3E');
  g.addColorStop(0.5, '#58B654');
  g.addColorStop(0.75, '#317A3C');
  g.addColorStop(1.0, '#4FA84F');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle vertical waxy cuticle striations along Hylocereus flutes
  const rng = mulberry32(612);
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle =
      rng() > 0.5 ? 'rgba(182, 224, 152, 0.10)' : 'rgba(26, 62, 32, 0.12)';
    ctx.fillRect(rng() * 256, rng() * 128, 12 + rng() * 28, 2 + rng() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.0);
  return tex;
}

// ============================================================================
// Expansive Twilight Sky Dome Shader (Radius 230 for miles-deep horizon!)
// ============================================================================
function createTwilightSkyDome(mood: DragonFarmMoodId): {
  mesh: THREE.Mesh;
  uniforms: {
    uZenith: { value: THREE.Color };
    uMid: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
  };
  stars: THREE.Points;
  moon: THREE.Mesh;
  dispose: () => void;
} {
  const m =
    DRAGON_FARM_MOOD_OPTIONS.find((x) => x.id === mood) ??
    DRAGON_FARM_MOOD_OPTIONS[0];
  const uniforms = {
    uZenith: { value: new THREE.Color(m.zenithHex) },
    uMid: { value: new THREE.Color(m.midHex) },
    uHorizon: { value: new THREE.Color(m.horizonHex) },
  };
  const geo = new THREE.SphereGeometry(230, 36, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y * 0.96 + 0.06, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.30, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.82, h));
        // Soft warm sunset glow off the back-left horizon
        float sunGlow = pow(max(dot(normalize(vWorldDir), normalize(vec3(-0.62, 0.13, -0.77))), 0.0), 5.5);
        col += vec3(0.98, 0.60, 0.34) * sunGlow * 0.30;
        // Faint warm low cloud-band wisps
        float band = smoothstep(0.05, 0.16, h) * (1.0 - smoothstep(0.22, 0.42, h));
        float wisp = 0.5 + 0.5 * sin(vWorldDir.x * 11.0 + vWorldDir.z * 7.0) * cos(vWorldDir.z * 9.0 - vWorldDir.x * 5.0);
        col += vec3(0.96, 0.72, 0.56) * band * wisp * 0.09;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'DragonFarm_SkyDome';

  // Soft twinkling twilight stars across the broad upper sky
  const starCount = 220;
  const rng = mulberry32(777);
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = 0.06 + rng() * 0.92;
    const r = 195;
    starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r + 18;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: '#FFF4D4',
    size: 0.95,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'DragonFarm_TwilightStars';

  const moonGeo = new THREE.SphereGeometry(5.6, 22, 16);
  const moonMat = new THREE.MeshBasicMaterial({ color: '#FFF1C6', fog: false });
  const moon = new THREE.Mesh(moonGeo, moonMat);
  moon.name = 'DragonFarm_Moon';
  moon.position.set(-82, 54, -128);

  return {
    mesh,
    uniforms,
    stars,
    moon,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      starGeo.dispose();
      starMat.dispose();
      moonGeo.dispose();
      moonMat.dispose();
    },
  };
}

// ============================================================================
// High-Poly Three-Winged Fluted Hylocereus Cactus Stem Geometry
// + Returns Areole Node Transforms along the 3 Scalloped Waxy Wing Margins!
// ============================================================================
interface AreoleAnchor {
  pos: THREE.Vector3;
  normal: THREE.Vector3;
  tangent: THREE.Vector3;
}

function buildFlutedHylocereusStemGeo(
  curve: THREE.CatmullRomCurve3,
  radius: number,
  tubularSegs = 22,
  radialSegs = 18,
  lobeCount = 3.5,
  collectAreoles = false,
  outAreoles?: AreoleAnchor[],
  areoleStep = 4,
  twistRad = 0.0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const colFlute = new THREE.Color('#2B783B');
  const colWing = new THREE.Color('#47AD4E');
  const colMargin = new THREE.Color('#74CA56');
  const tmpColor = new THREE.Color();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const P = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const T = frames.tangents[i];

    // Authentic Hylocereus scalloped segment waves along stem length
    const scallopWave = Math.abs(Math.sin(u * Math.PI * lobeCount));
    const lobe = 0.78 + 0.34 * Math.pow(scallopWave, 0.72);
    const taper = 1.0 - Math.pow(u, 2.4) * 0.44;
    const twist = u * twistRad;

    for (let j = 0; j <= radialSegs; j++) {
      const frac = j / radialSegs;
      const theta = frac * Math.PI * 2 + twist;

      // 3 crisp flattened fleshy wings with deeply recessed concave side flutes!
      const triPhase = (frac * 3) % 1; // 0..1 inside each 120° sector
      const wingDist = Math.min(triPhase, 1 - triPhase) * 2; // 0 at wing crest, 1 at concave valley
      const fluteShape = Math.pow(1 - wingDist, 1.85); // sharp sculpted fin-like cactus wing!
      const ridgeCrest = Math.pow(1 - wingDist, 8.0) * 0.14; // raised waxy scalloped margin lip!
      const rib = 0.38 + 0.92 * fluteShape + ridgeCrest;

      // Slight undulation along the wing edge crests only
      const marginLobe = 1.0 + (lobe - 1.0) * (0.45 + 0.55 * fluteShape);
      const r = radius * rib * marginLobe * taper;
      const cos = Math.cos(theta) * r;
      const sin = Math.sin(theta) * r;

      const vx = P.x + cos * N.x + sin * B.x;
      const vy = P.y + cos * N.y + sin * B.y;
      const vz = P.z + cos * N.z + sin * B.z;
      positions.push(vx, vy, vz);
      uvs.push(u * 2.0, frac);

      // Rich flat-vector vertex tint: dark emerald flutes -> vibrant wing -> waxy chartreuse margin
      if (wingDist > 0.38) {
        tmpColor.lerpColors(colWing, colFlute, (wingDist - 0.38) / 0.62);
      } else {
        tmpColor.lerpColors(colMargin, colWing, wingDist / 0.38);
      }
      // Subtle warm lime-yellow young growth near tips
      if (u > 0.78) {
        tmpColor.lerp(colMargin, (u - 0.78) / 0.22 * 0.35);
      }
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);

      // Collect areole node anchors strictly at the 3 wing crests (not seam duplicate j=radialSegs)
      if (
        collectAreoles &&
        outAreoles &&
        j < radialSegs &&
        j % (radialSegs / 3) === 0 &&
        i >= 2 &&
        i <= tubularSegs - 2 &&
        i % areoleStep === 0
      ) {
        const outDir = new THREE.Vector3(
          Math.cos(theta) * N.x + Math.sin(theta) * B.x,
          Math.cos(theta) * N.y + Math.sin(theta) * B.y,
          Math.cos(theta) * N.z + Math.sin(theta) * B.z
        ).normalize();
        outAreoles.push({
          pos: new THREE.Vector3(vx, vy, vz),
          normal: outDir,
          tangent: T.clone().normalize(),
        });
      }
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      // Strict outward winding for right-handed Frenet frame (B × T = +N)
      indices.push(a, b, c, b, d, c);
    }
  }

  // Cap base cleanly (outward normal = -T)
  const baseCenterIdx = positions.length / 3;
  const baseP = curve.getPointAt(0);
  positions.push(baseP.x, baseP.y, baseP.z);
  uvs.push(0, 0.5);
  colors.push(colFlute.r, colFlute.g, colFlute.b);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(baseCenterIdx, j + 1, j);
  }

  // Cap tip cleanly (outward normal = +T)
  const tipCenterIdx = positions.length / 3;
  const tipP = curve.getPointAt(1);
  positions.push(tipP.x, tipP.y, tipP.z);
  uvs.push(1, 0.5);
  colors.push(colMargin.r, colMargin.g, colMargin.b);
  const lastRow = tubularSegs * stride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(tipCenterIdx, lastRow + j, lastRow + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// Detailed Magenta Dragon Fruit with Layered Curved Lime-Green & Red-Tipped Bracts
// ============================================================================
function buildDragonFruit(
  reg: FarmRegistry,
  bodyPair: MaterialPair,
  bractPair: MaterialPair,
  bractTipPair: MaterialPair,
  fruitGeo: THREE.BufferGeometry,
  bractGeo: THREE.BufferGeometry,
  scale = 1.0
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'DragonFruit';
  grp.scale.setScalar(scale);

  const body = addMesh(reg, fruitGeo, bodyPair, true, true, false);
  grp.add(body);

  // Lower overlapping whorl (6 curved fleshy bracts)
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const bract = addMesh(reg, bractGeo, bractPair, false, false, false);
    const tier = i % 2 === 0 ? 0.045 : -0.015;
    bract.position.set(Math.cos(ang) * 0.092, tier, Math.sin(ang) * 0.092);
    bract.rotation.set(0.30, -ang + Math.PI * 0.5, -0.76);
    grp.add(bract);
  }
  // Mid/upper alternating bract whorl (5 slightly narrower bracts)
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.34;
    const bract = addMesh(
      reg,
      bractGeo,
      i % 2 === 0 ? bractTipPair : bractPair,
      false,
      false,
      false
    );
    bract.scale.set(0.88, 0.92, 1.0);
    bract.position.set(Math.cos(ang) * 0.078, 0.088, Math.sin(ang) * 0.078);
    bract.rotation.set(0.24, -ang + Math.PI * 0.5, -0.58);
    grp.add(bract);
  }
  // Bottom calyx crown bracts sweeping gracefully outward
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.4;
    const bract = addMesh(reg, bractGeo, bractPair, false, false, false);
    bract.scale.setScalar(0.84);
    bract.position.set(Math.cos(ang) * 0.056, -0.102, Math.sin(ang) * 0.056);
    bract.rotation.set(0.22, -ang + Math.PI * 0.5, -1.16);
    grp.add(bract);
  }

  return grp;
}

// ============================================================================
// Layered White-and-Gold Night-Blooming Dragon Fruit Blossom ("Queen of the Night")
// ============================================================================
function buildNightBlossom(
  reg: FarmRegistry,
  sepalPair: MaterialPair,
  petalOuterPair: MaterialPair,
  petalInnerPair: MaterialPair,
  stamenPair: MaterialPair,
  pistilPair: MaterialPair,
  sepalGeo: THREE.BufferGeometry,
  petalGeo: THREE.BufferGeometry,
  stamenGeo: THREE.BufferGeometry,
  pistilGeo: THREE.BufferGeometry,
  scale = 1.0
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'DragonFruit_NightBlossom';
  grp.scale.setScalar(scale);

  // Outer chartreuse-yellow reflexed sepals (8 pointed rays)
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const sep = addMesh(reg, sepalGeo, sepalPair, false, false, false);
    sep.rotation.order = 'YXZ';
    sep.rotation.y = ang;
    sep.rotation.x = 1.12;
    grp.add(sep);
  }

  // Outer whorl of broad creamy-white overlapping curved petals (8)
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pet = addMesh(reg, petalGeo, petalOuterPair, false, false, false);
    pet.rotation.order = 'YXZ';
    pet.rotation.y = ang;
    pet.rotation.x = 0.84;
    pet.scale.set(1.06, 1.06, 1.0);
    grp.add(pet);
  }

  // Inner whorl of crisp luminous ivory-white cupped petals (7)
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2 + 0.22;
    const pet = addMesh(reg, petalGeo, petalInnerPair, false, false, false);
    pet.rotation.order = 'YXZ';
    pet.rotation.y = ang;
    pet.rotation.x = 0.56;
    pet.scale.set(0.76, 0.84, 1.0);
    grp.add(pet);
  }

  // Dense ring of warm golden anthers/stamens radiating out of the throat
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const st = addMesh(reg, stamenGeo, stamenPair, false, false, false);
    st.position.set(Math.cos(ang) * 0.022, 0.022, Math.sin(ang) * 0.022);
    st.rotation.order = 'YXZ';
    st.rotation.y = ang;
    st.rotation.x = 0.34;
    grp.add(st);
  }

  // Central elongated pale-gold pistil / multi-lobed stigma
  const pistil = addMesh(reg, pistilGeo, pistilPair, false, false, false);
  pistil.position.y = 0.075;
  grp.add(pistil);

  return grp;
}

// ============================================================================
// Hero Dragon Fruit Trellis (Concrete Pillar, Tire, Straw Mulch, Fluted Stems,
// Clinging Aerial Roots, Areoles & Spines, Night Blossoms & Magenta Fruits)
// ============================================================================
interface SharedTrellisAssets {
  concretePair: MaterialPair;
  tirePair: MaterialPair;
  jutePair: MaterialPair;
  rootPair: MaterialPair;
  strawPair: MaterialPair;
  vinePairs: MaterialPair[];
  fruitBodyPair: MaterialPair;
  fruitBractPair: MaterialPair;
  fruitBractTipPair: MaterialPair;
  sepalPair: MaterialPair;
  petalOuterPair: MaterialPair;
  petalInnerPair: MaterialPair;
  stamenPair: MaterialPair;
  pistilPair: MaterialPair;
  pillarGeo: THREE.BufferGeometry;
  footingGeo: THREE.BufferGeometry;
  armGeo: THREE.BufferGeometry;
  tireGeo: THREE.BufferGeometry;
  treadGeo: THREE.BufferGeometry;
  tieGeo: THREE.BufferGeometry;
  mulchRingGeo: THREE.BufferGeometry;
  fruitGeo: THREE.BufferGeometry;
  bractGeo: THREE.BufferGeometry;
  sepalGeo: THREE.BufferGeometry;
  petalGeo: THREE.BufferGeometry;
  stamenGeo: THREE.BufferGeometry;
  pistilGeo: THREE.BufferGeometry;
}

interface GlobalAreoleBucket {
  matrices: THREE.Matrix4[];
  spineMatrices: THREE.Matrix4[];
  aerialRootMatrices: THREE.Matrix4[];
}

function buildDragonFruitTrellis(
  reg: FarmRegistry,
  shared: SharedTrellisAssets,
  bucket: GlobalAreoleBucket,
  worldPos: THREE.Vector3,
  seed: number,
  isUltraHero: boolean
): { group: THREE.Group; canopySway: THREE.Group; fruitCount: number; blossomCount: number } {
  const rng = mulberry32(seed);
  const group = new THREE.Group();
  group.name = `DragonFruitTrellis_${seed}`;
  group.position.copy(worldPos);

  let fruitCount = 0;
  let blossomCount = 0;

  // Organic golden straw mulch ring nestled around base of pillar on soil bed
  const mulch = addMesh(reg, shared.mulchRingGeo, shared.strawPair, false, true, false);
  mulch.position.y = 0.025;
  mulch.rotation.y = rng() * Math.PI * 2;
  mulch.scale.set(0.95 + rng() * 0.14, 1.0, 0.95 + rng() * 0.14);
  group.add(mulch);

  // Chamfered grey concrete pillar + base footing embedded into soil bed
  const footing = addMesh(reg, shared.footingGeo, shared.concretePair, true, true, false);
  footing.position.y = 0.08;
  group.add(footing);

  const pillar = addMesh(reg, shared.pillarGeo, shared.concretePair, true, true, false);
  pillar.position.y = 1.05;
  group.add(pillar);

  // Short top T-brace steel/concrete pins holding the old rubber tire
  const arm1 = addMesh(reg, shared.armGeo, shared.concretePair, false, false, false);
  arm1.position.y = 1.98;
  group.add(arm1);
  const arm2 = addMesh(reg, shared.armGeo, shared.concretePair, false, false, false);
  arm2.position.y = 1.98;
  arm2.rotation.y = Math.PI * 0.5;
  group.add(arm2);

  // Old black rubber tire perched flat atop concrete pillar
  const tireGrp = new THREE.Group();
  tireGrp.position.y = 2.06;
  const tire = addMesh(reg, shared.tireGeo, shared.tirePair, true, true, false);
  tire.rotation.x = Math.PI * 0.5;
  tireGrp.add(tire);

  const lugCount = isUltraHero ? 16 : 12;
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = addMesh(reg, shared.treadGeo, shared.tirePair, false, false, false);
    lug.position.set(Math.cos(a) * 0.44, 0, Math.sin(a) * 0.44);
    lug.rotation.y = -a;
    tireGrp.add(lug);
  }
  group.add(tireGrp);

  const _up = new THREE.Vector3(0, 1, 0);
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _wp = new THREE.Vector3();
  const _dir = new THREE.Vector3();

  // Helper to stamp raised areole + fine spine cluster in world space into shared InstancedMesh buckets
  const pushAreoles = (
    areoles: AreoleAnchor[],
    localOffsetY: number,
    areoleScale: number
  ) => {
    for (const a of areoles) {
      _wp.set(worldPos.x + a.pos.x, worldPos.y + localOffsetY + a.pos.y, worldPos.z + a.pos.z);
      _q.setFromUnitVectors(_up, a.normal);
      _s.setScalar(areoleScale);
      _m.compose(_wp, _q, _s);
      bucket.matrices.push(_m.clone());

      // Fine radiating spine cluster (3 crisp angled spines per areole on hero rows!)
      if (isUltraHero) {
        for (let k = 0; k < 3; k++) {
          const spAng = (k / 3) * Math.PI * 2 + rng() * 0.3;
          _dir
            .copy(a.normal)
            .addScaledVector(a.tangent, Math.cos(spAng) * 0.55)
            .addScaledVector(
              new THREE.Vector3().crossVectors(a.normal, a.tangent),
              Math.sin(spAng) * 0.55
            )
            .normalize();
          _q.setFromUnitVectors(_up, _dir);
          _s.set(0.85, 0.8 + rng() * 0.45, 0.85);
          _m.compose(_wp, _q, _s);
          bucket.spineMatrices.push(_m.clone());
        }
      }
    }
  };

  // 4 Climbing high-poly 3-winged fluted Hylocereus stems + aerial clinging roots!
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
    const r = 0.148;
    const climbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * (r + 0.045), 0.04, Math.sin(ang) * (r + 0.045)),
      new THREE.Vector3(Math.cos(ang + 0.05) * r, 0.72, Math.sin(ang + 0.05) * r),
      new THREE.Vector3(Math.cos(ang - 0.04) * r, 1.42, Math.sin(ang - 0.04) * r),
      new THREE.Vector3(Math.cos(ang) * 0.18, 2.08, Math.sin(ang) * 0.18),
    ]);
    const climbAreoles: AreoleAnchor[] = [];
    const climbGeo = buildFlutedHylocereusStemGeo(
      climbCurve,
      0.062,
      isUltraHero ? 18 : 13,
      isUltraHero ? 18 : 12,
      3.5,
      isUltraHero,
      climbAreoles,
      4,
      0.22
    );
    const climbMesh = addMesh(reg, climbGeo, shared.vinePairs[s % 2], true, true);
    group.add(climbMesh);

    if (isUltraHero) {
      pushAreoles(climbAreoles, 0, 1.0);
    }

    // Aerial clinging roots wrapping tightly around the concrete pillar faces!
    const rootCount = isUltraHero ? 7 : 3;
    for (let rt = 0; rt < rootCount; rt++) {
      const u = 0.16 + (rt / rootCount) * 0.72 + (rng() - 0.5) * 0.05;
      const pt = climbCurve.getPointAt(Math.min(0.95, Math.max(0.1, u)));
      const sideSign = rt % 2 === 0 ? 1 : -1;
      const tangentX = -Math.sin(ang) * sideSign;
      const tangentZ = Math.cos(ang) * sideSign;
      _wp.set(
        worldPos.x + pt.x * 0.92 + tangentX * 0.032,
        worldPos.y + pt.y,
        worldPos.z + pt.z * 0.92 + tangentZ * 0.032
      );
      _dir
        .set(
          tangentX * 0.86 - Math.cos(ang) * 0.42,
          -0.25 + (rng() - 0.5) * 0.3,
          tangentZ * 0.86 - Math.sin(ang) * 0.42
        )
        .normalize();
      _q.setFromUnitVectors(_up, _dir);
      _s.set(0.85, 0.75 + rng() * 0.65, 0.85);
      _m.compose(_wp, _q, _s);
      bucket.aerialRootMatrices.push(_m.clone());
    }
  }

  // Two soft brown jute tie bands binding climbing stems to concrete post
  for (const ty of [0.76, 1.44]) {
    const tie = addMesh(reg, shared.tieGeo, shared.jutePair, false, false, false);
    tie.position.y = ty;
    group.add(tie);
  }

  // Lush Umbrella Canopy: 16 draping 3-winged fluted Hylocereus stems!
  const canopySway = new THREE.Group();
  canopySway.name = `CanopySway_${seed}`;
  canopySway.position.y = 2.06;
  group.add(canopySway);

  // Each hero plant has a distinct age/fullness profile, silhouette & fruit load!
  const canopyScale = 0.84 + rng() * 0.30;
  canopySway.scale.set(
    canopyScale * (0.94 + rng() * 0.14),
    canopyScale * (0.90 + rng() * 0.20),
    canopyScale * (0.94 + rng() * 0.14)
  );
  // Subtle organic clump bias so canopies aren't perfectly symmetric
  const clumpAngle = rng() * Math.PI * 2;
  const clumpStrength = 0.10 + rng() * 0.18;

  // Varied vine count: sparse young (9–11), balanced (12–15), lush mature (16–20)
  const vineCount = isUltraHero
    ? 10 + Math.floor(rng() * 11)
    : 8 + Math.floor(rng() * 9);

  // Per-plant fruitfulness (some heavily loaded, some moderate, some carrying just a few!)
  const fruitRoll = rng();
  const fruitChance =
    fruitRoll < 0.22 ? 0.24 : fruitRoll < 0.65 ? 0.52 : 0.82;
  const plantFruitSizeBias = 0.78 + rng() * 0.44;

  for (let v = 0; v < vineCount; v++) {
    const baseAng = (v / vineCount) * Math.PI * 2;
    const ang =
      baseAng +
      Math.sin(baseAng - clumpAngle) * clumpStrength +
      (rng() - 0.5) * 0.24;
    const isOuter = v % 3 !== 0;
    const reach = isOuter ? 0.70 + rng() * 0.48 : 0.48 + rng() * 0.30;
    const drapeDrop = isOuter ? -0.45 - rng() * 0.68 : -0.14 - rng() * 0.38;
    const archH = 0.20 + rng() * 0.34;

    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const tx = -dz * (rng() - 0.5) * 0.28;
    const tz = dx * (rng() - 0.5) * 0.28;

    const drapeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dx * 0.14, 0.02, dz * 0.14),
      new THREE.Vector3(dx * 0.42, archH, dz * 0.42),
      new THREE.Vector3(
        dx * (reach * 0.78) + tx * 0.4,
        archH * 0.28,
        dz * (reach * 0.78) + tz * 0.4
      ),
      new THREE.Vector3(dx * reach + tx, drapeDrop, dz * reach + tz),
    ]);
    const vineAreoles: AreoleAnchor[] = [];
    const vineGeo = buildFlutedHylocereusStemGeo(
      drapeCurve,
      (isOuter ? 0.056 : 0.050) * (0.86 + rng() * 0.28),
      isUltraHero ? 18 : 11,
      isUltraHero ? 18 : 12,
      3.0 + Math.floor(rng() * 2),
      isUltraHero && v % 2 === 0,
      vineAreoles,
      5,
      (rng() - 0.5) * 0.45
    );
    const matPair = shared.vinePairs[(v + seed) % shared.vinePairs.length];
    const vineMesh = addMesh(reg, vineGeo, matPair, true, true);
    canopySway.add(vineMesh);

    if (isUltraHero && vineAreoles.length > 0) {
      pushAreoles(vineAreoles, 2.06, 0.92);
    }

    // Load each plant organically with varied fruit count & size!
    if (rng() < fruitChance) {
      const fruitPt = drapeCurve.getPointAt(0.72 + rng() * 0.24);
      const individualScale =
        plantFruitSizeBias * (0.72 + rng() * 0.58);
      const fruit = buildDragonFruit(
        reg,
        shared.fruitBodyPair,
        shared.fruitBractPair,
        shared.fruitBractTipPair,
        shared.fruitGeo,
        shared.bractGeo,
        Math.min(1.48, Math.max(0.64, individualScale))
      );
      fruit.position.set(
        fruitPt.x + dx * 0.052,
        fruitPt.y - 0.068,
        fruitPt.z + dz * 0.052
      );
      fruit.rotation.set((rng() - 0.5) * 0.28, ang, (rng() - 0.5) * 0.28);
      canopySway.add(fruit);
      fruitCount++;
    }
  }

  // Ensure even very sparse hero plants show at least 1 fruit
  if (fruitCount === 0) {
    const fAng = rng() * Math.PI * 2;
    const f = buildDragonFruit(
      reg,
      shared.fruitBodyPair,
      shared.fruitBractPair,
      shared.fruitBractTipPair,
      shared.fruitGeo,
      shared.bractGeo,
      0.78 + rng() * 0.34
    );
    f.position.set(Math.cos(fAng) * 0.80, -0.34, Math.sin(fAng) * 0.80);
    f.rotation.set(0.15, fAng, -0.15);
    canopySway.add(f);
    fruitCount++;
  }

  // Varied layered white-and-gold night-blooming dragon fruit blossoms (0 to 4)!
  const numBlossoms = isUltraHero
    ? Math.floor(rng() * 4)
    : rng() < 0.55
      ? 1 + Math.floor(rng() * 2)
      : 0;
  for (let b = 0; b < numBlossoms; b++) {
    const flAng = (b / Math.max(1, numBlossoms)) * Math.PI * 2 + rng() * 1.4;
    const fl = buildNightBlossom(
      reg,
      shared.sepalPair,
      shared.petalOuterPair,
      shared.petalInnerPair,
      shared.stamenPair,
      shared.pistilPair,
      shared.sepalGeo,
      shared.petalGeo,
      shared.stamenGeo,
      shared.pistilGeo,
      0.86 + rng() * 0.42
    );
    fl.position.set(
      Math.cos(flAng) * (0.76 + rng() * 0.18),
      -0.06 + rng() * 0.22,
      Math.sin(flAng) * (0.76 + rng() * 0.18)
    );
    fl.rotation.set(0.55, -flAng + Math.PI * 0.5, -0.78);
    canopySway.add(fl);
    blossomCount++;
  }

  return { group, canopySway, fruitCount, blossomCount };
}

// ============================================================================
// Stylized Bangladeshi Farmer with Traditional Gamcha Around Their Neck
// ============================================================================
function buildBangladeshiFarmer(
  reg: FarmRegistry,
  fruitBodyPair: MaterialPair,
  fruitBractPair: MaterialPair,
  fruitBractTipPair: MaterialPair,
  fruitGeo: THREE.BufferGeometry,
  bractGeo: THREE.BufferGeometry
): {
  group: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  headPivot: THREE.Group;
  eyeMeshes: THREE.Mesh[];
  basketGroup: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'BangladeshiFarmer';

  const gamchaTex = createGamchaTexture();
  if (gamchaTex) reg.textures.push(gamchaTex);
  const lungiTex = createLungiTexture();
  if (lungiTex) reg.textures.push(lungiTex);

  const skinPair = makePair(reg, '#A86D48', { roughness: 0.78, metalness: 0.0 });
  const hairPair = makePair(reg, '#232024', { roughness: 0.85, metalness: 0.0 });
  const shirtPair = makePair(reg, '#F2EBDC', { roughness: 0.90, metalness: 0.0 });
  const lungiPair = makePair(reg, '#2B4A6F', { map: lungiTex, roughness: 0.92, metalness: 0.0 });
  const gamchaPair = makePair(reg, '#D93832', { map: gamchaTex, roughness: 0.88, metalness: 0.0 });
  const sandalPair = makePair(reg, '#4C3626', { roughness: 0.85, metalness: 0.0 });
  const basketPair = makePair(reg, '#C29356', { roughness: 0.90, metalness: 0.0 });
  const basketRimPair = makePair(reg, '#8F6432', { roughness: 0.88, metalness: 0.0 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1E1B1E' });
  reg.materials.push(eyeMat);

  const sandalGeo = new THREE.BoxGeometry(0.11, 0.036, 0.21);
  const legGeo = new THREE.CylinderGeometry(0.056, 0.048, 0.24, 10);
  for (const side of [-1, 1] as const) {
    const sandal = addMesh(reg, sandalGeo, sandalPair, true, true);
    sandal.position.set(side * 0.11, 0.018, 0.02);
    group.add(sandal);
    const ankle = addMesh(reg, legGeo, skinPair, true, true);
    ankle.position.set(side * 0.11, 0.14, 0);
    group.add(ankle);
  }

  const lungi = addMesh(
    reg,
    new THREE.CylinderGeometry(0.195, 0.245, 0.72, 16),
    lungiPair,
    true,
    true
  );
  lungi.position.y = 0.56;
  group.add(lungi);

  const torso = addMesh(
    reg,
    new THREE.CylinderGeometry(0.205, 0.215, 0.58, 16),
    shirtPair,
    true,
    true
  );
  torso.position.y = 1.13;
  group.add(torso);

  const shGeo = new THREE.SphereGeometry(0.205, 16, 10);
  shGeo.scale(1.12, 0.52, 0.82);
  const sh = addMesh(reg, shGeo, shirtPair, true, true);
  sh.position.y = 1.38;
  group.add(sh);

  const neck = addMesh(
    reg,
    new THREE.CylinderGeometry(0.068, 0.078, 0.12, 10),
    skinPair,
    true,
    true
  );
  neck.position.y = 1.48;
  group.add(neck);

  // Traditional red-cream-green checkered gamcha wrapped around neck + chest tails
  const collarGeo = new THREE.TorusGeometry(0.155, 0.048, 10, 20);
  collarGeo.rotateX(Math.PI * 0.5 + 0.16);
  const gamchaCollar = addMesh(reg, collarGeo, gamchaPair, true, true);
  gamchaCollar.position.set(0, 1.44, 0.02);
  group.add(gamchaCollar);

  for (const side of [-1, 1] as const) {
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.088, 1.43, 0.14),
      new THREE.Vector3(side * 0.105, 1.24, 0.215),
      new THREE.Vector3(side * 0.095, 1.00 + (side === 1 ? -0.04 : 0.03), 0.225),
    ]);
    const tailGeo = new THREE.TubeGeometry(tailCurve, 10, 0.048, 6, false);
    tailGeo.scale(1.25, 1.0, 0.36);
    const tail = addMesh(reg, tailGeo, gamchaPair, true, true);
    group.add(tail);
  }

  const headPivot = new THREE.Group();
  headPivot.name = 'Farmer_Head';
  headPivot.position.set(0, 1.54, 0);
  group.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.155, 20, 16);
  headGeo.scale(0.95, 1.06, 0.96);
  const head = addMesh(reg, headGeo, skinPair, true, true);
  head.position.y = 0.12;
  headPivot.add(head);

  const hairGeo = new THREE.SphereGeometry(0.162, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hairGeo.scale(0.98, 1.02, 1.0);
  const hair = addMesh(reg, hairGeo, hairPair, true, true);
  hair.position.set(0, 0.145, -0.015);
  hair.rotation.x = -0.22;
  headPivot.add(hair);

  const earGeo = new THREE.SphereGeometry(0.036, 8, 8);
  for (const side of [-1, 1] as const) {
    const ear = addMesh(reg, earGeo, skinPair, false, false);
    ear.position.set(side * 0.142, 0.11, -0.01);
    headPivot.add(ear);
  }

  const eyeGeo = new THREE.SphereGeometry(0.018, 8, 8);
  reg.geometries.push(eyeGeo);
  const eyeMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.055, 0.125, 0.132);
    headPivot.add(eye);
    eyeMeshes.push(eye);
  }

  const noseGeo = new THREE.ConeGeometry(0.022, 0.048, 7);
  noseGeo.rotateX(Math.PI * 0.42);
  const nose = addMesh(reg, noseGeo, skinPair, false, false);
  nose.position.set(0, 0.095, 0.148);
  headPivot.add(nose);

  const stache = addMesh(reg, new THREE.BoxGeometry(0.088, 0.018, 0.022), hairPair, false, false);
  stache.position.set(0, 0.064, 0.138);
  headPivot.add(stache);

  const buildArm = (side: 1 | -1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.24, 1.36, 0);

    const sleeve = addMesh(
      reg,
      new THREE.CylinderGeometry(0.064, 0.058, 0.24, 10),
      shirtPair,
      true,
      true
    );
    sleeve.position.y = -0.10;
    armPivot.add(sleeve);

    const forearm = addMesh(
      reg,
      new THREE.CylinderGeometry(0.048, 0.040, 0.28, 10),
      skinPair,
      true,
      true
    );
    forearm.position.set(0, -0.32, 0.02);
    forearm.rotation.x = -0.25;
    armPivot.add(forearm);

    const hand = addMesh(reg, new THREE.SphereGeometry(0.048, 10, 8), skinPair, true, true);
    hand.position.set(0, -0.45, 0.06);
    armPivot.add(hand);

    group.add(armPivot);
    return armPivot;
  };

  const rightArmPivot = buildArm(1);
  const leftArmPivot = buildArm(-1);

  const basketGroup = new THREE.Group();
  basketGroup.name = 'Farmer_HarvestBasket';
  basketGroup.position.set(-0.52, 0, 0.30);

  const basket = addMesh(
    reg,
    new THREE.CylinderGeometry(0.30, 0.21, 0.27, 16),
    basketPair,
    true,
    true
  );
  basket.position.y = 0.135;
  basketGroup.add(basket);

  const rimGeo = new THREE.TorusGeometry(0.30, 0.026, 8, 20);
  rimGeo.rotateX(Math.PI * 0.5);
  const rim = addMesh(reg, rimGeo, basketRimPair, true, true);
  rim.position.y = 0.27;
  basketGroup.add(rim);

  const basketFruits: Array<[number, number, number, number]> = [
    [-0.11, 0.29, 0.04, 0.96],
    [0.11, 0.30, 0.03, 0.95],
    [0.0, 0.35, -0.06, 1.04],
    [0.02, 0.31, 0.14, 0.90],
    [-0.04, 0.30, -0.14, 0.88],
  ];
  for (const [fx, fy, fz, sc] of basketFruits) {
    const f = buildDragonFruit(
      reg,
      fruitBodyPair,
      fruitBractPair,
      fruitBractTipPair,
      fruitGeo,
      bractGeo,
      sc
    );
    f.position.set(fx, fy, fz);
    f.rotation.set(0.62, fx * 6, -0.45 + fz * 4);
    basketGroup.add(f);
  }
  group.add(basketGroup);

  return { group, rightArmPivot, leftArmPivot, headPivot, eyeMeshes, basketGroup };
}

// ============================================================================
// Bangladeshi Rural Horizon Flora: Coconut Palms, Mango Trees, Jackfruit Trees, Bamboo Groves
// ============================================================================
function buildPalmTree(
  reg: FarmRegistry,
  trunkPair: MaterialPair,
  frondPairs: MaterialPair[],
  coconutPair: MaterialPair,
  height: number,
  leanX: number,
  leanZ: number,
  seed: number
): { group: THREE.Group; crown: THREE.Group } {
  const rng = mulberry32(seed);
  const group = new THREE.Group();
  group.name = `PalmTree_${seed}`;

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.32, height * 0.36, leanZ * 0.32),
    new THREE.Vector3(leanX * 0.72, height * 0.72, leanZ * 0.72),
    new THREE.Vector3(leanX, height, leanZ),
  ]);
  const trunkSegs = 16;
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, trunkSegs, 0.24, 9, false);
  const pos = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= trunkSegs; i++) {
    const u = i / trunkSegs;
    const c = trunkCurve.getPointAt(u);
    const taper = 1.0 - u * 0.48;
    for (let j = 0; j <= 9; j++) {
      const idx = i * 10 + j;
      pos.setXYZ(
        idx,
        c.x + (pos.getX(idx) - c.x) * taper,
        c.y + (pos.getY(idx) - c.y) * taper,
        c.z + (pos.getZ(idx) - c.z) * taper
      );
    }
  }
  trunkGeo.computeVertexNormals();
  group.add(addMesh(reg, trunkGeo, trunkPair, true, true));

  const crown = new THREE.Group();
  crown.position.set(leanX, height, leanZ);
  group.add(crown);

  const nutGeo = new THREE.SphereGeometry(0.12, 8, 8);
  for (let n = 0; n < 5; n++) {
    const na = (n / 5) * Math.PI * 2;
    const nut = addMesh(reg, nutGeo, coconutPair, false, false);
    nut.position.set(Math.cos(na) * 0.15, -0.15, Math.sin(na) * 0.15);
    crown.add(nut);
  }

  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.95, 0.40, 2.25, 0.12);
  frondShape.lineTo(2.85, -0.22);
  frondShape.quadraticCurveTo(1.25, -0.32, 0, -0.04);
  frondShape.closePath();

  const frondGeo = new THREE.ExtrudeGeometry(frondShape, {
    depth: 0.04,
    bevelEnabled: false,
    curveSegments: 8,
  });
  frondGeo.translate(0, 0, -0.02);

  for (let f = 0; f < 10; f++) {
    const ang = (f / 10) * Math.PI * 2 + (rng() - 0.5) * 0.16;
    const fGrp = new THREE.Group();
    fGrp.rotation.y = ang;
    const tilt = -0.06 + (f % 2) * 0.25;
    const frond = addMesh(reg, frondGeo, frondPairs[f % frondPairs.length], true, false);
    frond.rotation.z = tilt;
    frond.rotation.x = 0.22;
    frond.scale.set(0.95 + rng() * 0.26, 0.92, 1.0);
    fGrp.add(frond);
    crown.add(fGrp);
  }

  return { group, crown };
}

function buildMangoTree(
  reg: FarmRegistry,
  trunkPair: MaterialPair,
  canopyPairs: MaterialPair[],
  mangoPair: MaterialPair,
  sharedLobeGeo: THREE.BufferGeometry,
  scale: number,
  seed: number,
  withFruit: boolean
): THREE.Group {
  const rng = mulberry32(seed);
  const grp = new THREE.Group();
  grp.name = `MangoTree_${seed}`;
  grp.scale.setScalar(scale);

  // Stout tapered bark trunk
  const trunk = addMesh(
    reg,
    new THREE.CylinderGeometry(0.28, 0.44, 2.5, 9),
    trunkPair,
    false,
    true
  );
  trunk.position.y = 1.25;
  grp.add(trunk);

  // 3 branching limbs reaching into broad billowing rounded mango crown
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI * 2 + rng() * 0.4;
    const limb = addMesh(
      reg,
      new THREE.CylinderGeometry(0.11, 0.18, 1.8, 7),
      trunkPair,
      false,
      true
    );
    limb.position.set(Math.cos(a) * 0.55, 2.7, Math.sin(a) * 0.55);
    limb.rotation.set(Math.sin(a) * 0.52, 0, -Math.cos(a) * 0.52);
    grp.add(limb);
  }

  // Lush billowing tiered flat-vector mango foliage lobes
  const lobes: Array<[number, number, number, number]> = [
    [0, 4.15, 0, 2.05],
    [-1.45, 3.6, 0.75, 1.45],
    [1.42, 3.65, -0.65, 1.52],
    [0.35, 3.7, 1.38, 1.38],
    [-0.45, 3.55, -1.32, 1.42],
    [0.85, 4.75, 0.45, 1.28],
    [-0.82, 4.68, -0.42, 1.22],
  ];
  lobes.forEach(([lx, ly, lz, ls], idx) => {
    const puff = addMesh(
      reg,
      sharedLobeGeo,
      canopyPairs[idx % canopyPairs.length],
      false,
      true,
      false
    );
    puff.position.set(lx + (rng() - 0.5) * 0.2, ly, lz + (rng() - 0.5) * 0.2);
    puff.scale.set(ls * 1.12, ls * 0.86, ls * 1.05);
    grp.add(puff);
  });

  if (withFruit) {
    const mGeo = new THREE.SphereGeometry(0.14, 7, 7);
    mGeo.scale(0.85, 1.22, 0.85);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng() * 0.4;
      const m = addMesh(reg, mGeo, mangoPair, false, false);
      m.position.set(Math.cos(a) * 1.65, 2.95 + rng() * 0.45, Math.sin(a) * 1.65);
      grp.add(m);
    }
  }

  return grp;
}

function buildJackfruitTree(
  reg: FarmRegistry,
  trunkPair: MaterialPair,
  canopyPairs: MaterialPair[],
  jackfruitPair: MaterialPair,
  sharedLobeGeo: THREE.BufferGeometry,
  scale: number,
  seed: number
): THREE.Group {
  const rng = mulberry32(seed);
  const grp = new THREE.Group();
  grp.name = `JackfruitTree_${seed}`;
  grp.scale.setScalar(scale);

  // Broad trunk carrying heavy cauliflorous jackfruits!
  const trunk = addMesh(
    reg,
    new THREE.CylinderGeometry(0.32, 0.48, 3.0, 9),
    trunkPair,
    false,
    true
  );
  trunk.position.y = 1.5;
  grp.add(trunk);

  // Iconic large oval chartreuse-green jackfruits clinging right on the trunk!
  const jfGeo = new THREE.SphereGeometry(0.26, 9, 8);
  jfGeo.scale(0.76, 1.28, 0.76);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * 0.5;
    const jf = addMesh(reg, jfGeo, jackfruitPair, false, false);
    jf.position.set(Math.cos(a) * 0.42, 1.25 + i * 0.34, Math.sin(a) * 0.42);
    jf.rotation.set(0.18, a, (rng() - 0.5) * 0.25);
    grp.add(jf);
  }

  // Deep emerald rounded canopy
  const lobes: Array<[number, number, number, number]> = [
    [0, 4.65, 0, 2.15],
    [-1.28, 4.05, 0.85, 1.48],
    [1.32, 4.15, -0.78, 1.42],
    [0.12, 4.12, -1.25, 1.40],
    [-0.18, 4.08, 1.28, 1.38],
    [0, 5.55, 0, 1.32],
  ];
  lobes.forEach(([lx, ly, lz, ls], idx) => {
    const puff = addMesh(
      reg,
      sharedLobeGeo,
      canopyPairs[idx % canopyPairs.length],
      false,
      true,
      false
    );
    puff.position.set(lx, ly, lz);
    puff.scale.set(ls * 1.04, ls * 0.96, ls * 1.02);
    grp.add(puff);
  });

  return grp;
}

function buildVillageCluster(
  reg: FarmRegistry,
  wallPairs: MaterialPair[],
  roofTinPair: MaterialPair,
  roofThatchPair: MaterialPair,
  plinthPair: MaterialPair,
  woodPair: MaterialPair,
  strawPair: MaterialPair,
  winMat: THREE.MeshBasicMaterial,
  seed: number
): THREE.Group {
  const rng = mulberry32(seed);
  const grp = new THREE.Group();
  grp.name = `VillageCluster_${seed}`;

  const addHut = (
    hx: number,
    hz: number,
    rot: number,
    w: number,
    d: number,
    h: number,
    isThatch: boolean,
    wallIdx: number
  ) => {
    const hut = new THREE.Group();
    hut.position.set(hx, 0, hz);
    hut.rotation.y = rot;

    // Raised compacted mud plinth (bhita)
    const plinth = addMesh(
      reg,
      new THREE.BoxGeometry(w + 0.9, 0.35, d + 1.2),
      plinthPair,
      false,
      true
    );
    plinth.position.set(0, 0.175, 0.25);
    hut.add(plinth);

    // Main plastered mud/bamboo wall body
    const body = addMesh(
      reg,
      new THREE.BoxGeometry(w, h, d),
      wallPairs[wallIdx % wallPairs.length],
      false,
      true
    );
    body.position.y = 0.35 + h * 0.5;
    hut.add(body);

    // Pitched roof (either corrugated tin chala or warm golden thatched roof)
    const roof = addMesh(
      reg,
      new THREE.ConeGeometry(Math.max(w, d) * 0.86, 1.45, 4),
      isThatch ? roofThatchPair : roofTinPair,
      false,
      true
    );
    roof.position.set(0, 0.35 + h + 0.62, 0.12);
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(w / Math.max(w, d) * 1.18, 1.0, (d + 0.7) / Math.max(w, d) * 1.12);
    hut.add(roof);

    // Veranda wooden support posts
    for (const px of [-w * 0.44, 0, w * 0.44]) {
      const post = addMesh(
        reg,
        new THREE.CylinderGeometry(0.06, 0.07, h, 6),
        woodPair,
        false,
        false
      );
      post.position.set(px, 0.35 + h * 0.5, d * 0.5 + 0.42);
      hut.add(post);
    }

    // Warm glowing doorway & cottage window at twilight!
    const winGeo = new THREE.PlaneGeometry(0.55, 0.48);
    reg.geometries.push(winGeo);
    const win = new THREE.Mesh(winGeo, winMat);
    win.position.set(w * 0.24, 0.35 + h * 0.55, d * 0.5 + 0.02);
    hut.add(win);

    const doorGeo = new THREE.PlaneGeometry(0.62, h * 0.72);
    reg.geometries.push(doorGeo);
    const door = new THREE.Mesh(doorGeo, winMat);
    door.position.set(-w * 0.20, 0.35 + h * 0.36, d * 0.5 + 0.02);
    hut.add(door);

    grp.add(hut);
  };

  // Main courtyard houses arranged in classic Bangladeshi homestead L-layout
  addHut(0, 0, 0.15, 4.4, 2.8, 2.2, false, 0);
  addHut(-4.6, 1.8, 1.12, 3.2, 2.2, 1.85, true, 1);
  addHut(4.4, 2.1, -0.45, 3.4, 2.3, 1.9, false, 2);

  // Conical courtyard straw haystack (khorkuta pala)
  const hay = addMesh(
    reg,
    new THREE.ConeGeometry(1.15, 1.9, 10),
    strawPair,
    false,
    true
  );
  hay.position.set(2.2 + rng() * 0.8, 0.95, -2.5);
  grp.add(hay);

  return grp;
}

// ============================================================================
// Suspended Warm Glowing Yellow LED Bulb Strings
// ============================================================================
interface LedStringData {
  swayGroup: THREE.Group;
  bulbMeshes: THREE.Mesh[];
  haloMeshes: THREE.Mesh[];
}

function buildLedBulbString(
  reg: FarmRegistry,
  zStart: number,
  zEnd: number,
  xPos: number,
  polePair: MaterialPair,
  wirePair: MaterialPair,
  bulbMat: THREE.MeshStandardMaterial,
  haloMat: THREE.MeshBasicMaterial,
  bulbGeo: THREE.BufferGeometry,
  haloGeo: THREE.BufferGeometry,
  socketGeo: THREE.BufferGeometry,
  bulbCount = 13
): LedStringData {
  const stringRoot = new THREE.Group();
  stringRoot.name = `LedString_${xPos.toFixed(1)}`;
  stringRoot.position.x = xPos;

  const postHeight = 3.35;
  const postGeo = new THREE.CylinderGeometry(0.058, 0.072, postHeight, 8);
  for (const pz of [zStart, 0, zEnd]) {
    const post = addMesh(reg, postGeo, polePair, true, true);
    post.position.set(0, postHeight * 0.5, pz);
    stringRoot.add(post);
  }

  const swayGroup = new THREE.Group();
  swayGroup.position.y = postHeight - 0.08;
  stringRoot.add(swayGroup);

  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, zStart),
    new THREE.Vector3(0, -0.28, zStart * 0.5),
    new THREE.Vector3(0, -0.02, 0),
    new THREE.Vector3(0, -0.28, zEnd * 0.5),
    new THREE.Vector3(0, 0, zEnd),
  ]);
  const wireGeo = new THREE.TubeGeometry(wireCurve, 38, 0.017, 6, false);
  swayGroup.add(addMesh(reg, wireGeo, wirePair, false, false));

  const bulbMeshes: THREE.Mesh[] = [];
  const haloMeshes: THREE.Mesh[] = [];

  for (let i = 0; i < bulbCount; i++) {
    const u = (i + 0.5) / bulbCount;
    const pt = wireCurve.getPointAt(u);

    const dropGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.14, 5);
    const drop = addMesh(reg, dropGeo, wirePair, false, false);
    drop.position.set(pt.x, pt.y - 0.07, pt.z);
    swayGroup.add(drop);

    const socket = addMesh(reg, socketGeo, wirePair, false, false, false);
    socket.position.set(pt.x, pt.y - 0.15, pt.z);
    swayGroup.add(socket);

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(pt.x, pt.y - 0.23, pt.z);
    swayGroup.add(bulb);
    bulbMeshes.push(bulb);

    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(pt.x, pt.y - 0.23, pt.z);
    swayGroup.add(halo);
    haloMeshes.push(halo);
  }

  return { swayGroup, bulbMeshes, haloMeshes };
}

// ============================================================================
// Main Dragon Fruit Farm Controller API
// ============================================================================
export interface DragonFarmController {
  root: THREE.Group;
  applyConfig: (cfg: DragonFarmConfig) => void;
  update: (elapsed: number, delta: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

export function createDragonFruitFarm(
  initialConfig: DragonFarmConfig
): DragonFarmController {
  const root = new THREE.Group();
  root.name = 'DragonFruitFarmRoot';

  let config: DragonFarmConfig = { ...initialConfig };
  const ramp = createFlatCelRamp();

  const reg: FarmRegistry = {
    geometries: [],
    materials: [],
    textures: [],
    pairs: [],
    ramp,
    shadingMode: config.shadingMode,
  };

  // 1. Expansive Twilight Sky Dome + Stars + Moon
  const sky = createTwilightSkyDome(config.mood);
  root.add(sky.mesh, sky.stars, sky.moon);

  // Procedural Textures
  const soilTex = createSoilBedTexture();
  const groundTex = createFarmlandGroundTexture();
  const strawTex = createStrawTexture();
  const concreteTex = createConcreteTexture();
  const cactusWaxTex = createCactusWaxTexture();
  for (const t of [soilTex, groundTex, strawTex, concreteTex, cactusWaxTex]) {
    if (t) reg.textures.push(t);
  }

  // Smooth Matte Flat-Vector Material Pairs
  const groundPair = makePair(reg, '#5B7D48', {
    map: groundTex,
    roughness: 0.96,
    metalness: 0.0,
  });
  const hillNearPair = makePair(reg, '#4C6F47', { roughness: 0.96 });
  const hillFarPair = makePair(reg, '#355143', { roughness: 0.98 });
  const walkwayPair = makePair(reg, '#806147', { roughness: 0.95 });
  const soilBedPair = makePair(reg, '#6B462D', {
    map: soilTex,
    roughness: 0.96,
  });
  const waterChannelPair = makePair(reg, '#557A90', {
    roughness: 0.24,
    metalness: 0.08,
    emissive: '#3D5C76',
    emissiveIntensity: 0.22,
    polygonOffset: true,
  });
  const strawPair = makePair(reg, '#C9A258', {
    map: strawTex,
    roughness: 0.94,
    polygonOffset: true,
  });
  const bambooPair = makePair(reg, '#9C7B47', { roughness: 0.90 });
  const concretePair = makePair(reg, '#8F959F', {
    map: concreteTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const tirePair = makePair(reg, '#242830', { roughness: 0.88, metalness: 0.04 });
  const jutePair = makePair(reg, '#B8945F', { roughness: 0.92 });
  const rootPair = makePair(reg, '#9C825D', { roughness: 0.90 });
  const areolePair = makePair(reg, '#B5A878', { roughness: 0.86 });
  const spinePair = makePair(reg, '#E6D6B2', { roughness: 0.78 });
  const wirePair = makePair(reg, '#26242C', { roughness: 0.80, metalness: 0.12 });
  const polePair = makePair(reg, '#6C5338', { roughness: 0.90 });
  const pipePair = makePair(reg, '#3F657A', { roughness: 0.72, metalness: 0.08 });

  // Vertex-colored waxy 3-winged Hylocereus cactus materials (rich fluted shading!)
  const vinePairs = [
    makePair(reg, '#3E9B4B', {
      map: cactusWaxTex,
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.02,
    }),
    makePair(reg, '#4CB354', {
      vertexColors: true,
      roughness: 0.74,
      metalness: 0.02,
    }),
    makePair(reg, '#358842', {
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.02,
    }),
    makePair(reg, '#5CC058', {
      vertexColors: true,
      roughness: 0.70,
      metalness: 0.02,
    }),
  ];
  const distCanopyPair = makePair(reg, '#44A04B', {
    vertexColors: true,
    roughness: 0.78,
  });
  const distFruitPair = makePair(reg, '#FFFFFF', {
    vertexColors: true,
    roughness: 0.62,
    emissive: '#8A0F45',
    emissiveIntensity: 0.16,
  });

  // High-detail magenta dragon fruit + lime bracts + faint crimson-tipped bracts
  const fruitBodyPair = makePair(reg, '#EA247C', {
    roughness: 0.60,
    metalness: 0.02,
    emissive: '#B01256',
    emissiveIntensity: 0.18,
  });
  const fruitBractPair = makePair(reg, '#8AD63E', { roughness: 0.72 });
  const fruitBractTipPair = makePair(reg, '#A4C83C', { roughness: 0.72 });

  // Layered white-and-gold night blossom materials
  const sepalPair = makePair(reg, '#B9CA58', { roughness: 0.76, side: THREE.DoubleSide });
  const petalOuterPair = makePair(reg, '#FFF6E0', {
    roughness: 0.72,
    emissive: '#F2E0B2',
    emissiveIntensity: 0.10,
    side: THREE.DoubleSide,
  });
  const petalInnerPair = makePair(reg, '#FFFCF0', {
    roughness: 0.68,
    emissive: '#FFF2CE',
    emissiveIntensity: 0.16,
    side: THREE.DoubleSide,
  });
  const stamenPair = makePair(reg, '#F7CE48', {
    roughness: 0.68,
    emissive: '#DFA820',
    emissiveIntensity: 0.22,
  });
  const pistilPair = makePair(reg, '#FFE88A', { roughness: 0.68 });

  // Warm glowing yellow LED bulbs + additive halos
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#FFF088',
    emissive: new THREE.Color('#FFC62E'),
    emissiveIntensity: 2.1,
    roughness: 0.25,
    metalness: 0.0,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: '#FFD75A',
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const distLedMat = new THREE.MeshBasicMaterial({
    color: '#FFE06E',
  });
  reg.materials.push(bulbMat, haloMat, distLedMat);

  // Horizon trees & villages
  const grassTuftPair = makePair(reg, '#538E43', {
    roughness: 0.90,
    side: THREE.DoubleSide,
  });
  const palmTrunkPair = makePair(reg, '#7B5C42', { roughness: 0.92 });
  const palmFrondPairs = [
    makePair(reg, '#356E42', { roughness: 0.84, side: THREE.DoubleSide }),
    makePair(reg, '#498A4E', { roughness: 0.84, side: THREE.DoubleSide }),
  ];
  const coconutPair = makePair(reg, '#6A923A', { roughness: 0.78 });
  const treeTrunkPair = makePair(reg, '#654935', { roughness: 0.92 });
  const mangoCanopyPairs = [
    makePair(reg, '#326A3E', { roughness: 0.86 }),
    makePair(reg, '#418146', { roughness: 0.86 }),
    makePair(reg, '#2B5B37', { roughness: 0.88 }),
  ];
  const mangoFruitPair = makePair(reg, '#E6A834', { roughness: 0.70 });
  const jackfruitCanopyPairs = [
    makePair(reg, '#2A5936', { roughness: 0.88 }),
    makePair(reg, '#386F3F', { roughness: 0.86 }),
  ];
  const jackfruitPair = makePair(reg, '#94A63B', { roughness: 0.84 });
  const bambooCulmPair = makePair(reg, '#5B8F4A', { roughness: 0.78 });
  const bambooNodePair = makePair(reg, '#89AD6A', { roughness: 0.82 });
  const bambooLeafPair = makePair(reg, '#3F7D43', {
    roughness: 0.84,
    side: THREE.DoubleSide,
  });

  const villageWallPairs = [
    makePair(reg, '#C29A76', { roughness: 0.94 }),
    makePair(reg, '#D4B792', { roughness: 0.94 }),
    makePair(reg, '#A98268', { roughness: 0.95 }),
  ];
  const hutRoofTinPair = makePair(reg, '#6D7A8A', { roughness: 0.80, metalness: 0.12 });
  const hutRoofThatchPair = makePair(reg, '#B98C4E', { roughness: 0.96 });
  const plinthPair = makePair(reg, '#876348', { roughness: 0.95 });
  const hutWinMat = new THREE.MeshBasicMaterial({ color: '#FFD472' });
  reg.materials.push(hutWinMat);

  // 2. Vast Farmland Terrain Stretching Toward Miles-Away Horizon!
  const ground = addMesh(
    reg,
    new THREE.CylinderGeometry(210, 210, 0.5, 64),
    groundPair,
    false,
    true
  );
  ground.position.y = -0.26;
  root.add(ground);

  // Broad packed-earth orchard floor under hero rows
  const heroPad = addMesh(
    reg,
    new THREE.BoxGeometry(21.4, 0.08, 22.8),
    walkwayPair,
    false,
    true
  );
  heroPad.position.set(0, 0.0, 0);
  root.add(heroPad);

  // Soft distant layered green rolling horizon hills circling the entire valley
  const hillSpecs: Array<[number, number, number, number, number, number, boolean]> = [
    [-68, -2.5, -110, 48, 9.5, 28, true],
    [-12, -2.5, -135, 58, 12.2, 32, true],
    [52, -2.5, -118, 52, 10.6, 30, true],
    [108, -2.5, -62, 42, 8.8, 44, true],
    [-108, -2.5, -55, 44, 8.6, 46, true],
    [-44, -1.8, -74, 34, 6.2, 22, false],
    [40, -1.8, -78, 36, 6.8, 24, false],
    [98, -2.0, 18, 38, 6.4, 42, true],
    [-98, -2.0, 22, 36, 6.2, 40, true],
  ];
  for (const [hx, hy, hz, rx, ry, rz, isFar] of hillSpecs) {
    const hGeo = new THREE.SphereGeometry(1, 24, 16);
    hGeo.scale(rx, ry, rz);
    const hill = addMesh(reg, hGeo, isFar ? hillFarPair : hillNearPair, false, true);
    hill.position.set(hx, hy, hz);
    root.add(hill);
  }

  // 3. Shared High-Detail Botanical & Trellis Geometries
  const bedShape = new THREE.Shape();
  bedShape.moveTo(-0.88, 0);
  bedShape.lineTo(-0.74, 0.34);
  bedShape.lineTo(-0.56, 0.39);
  bedShape.lineTo(-0.36, 0.35);
  bedShape.lineTo(-0.18, 0.40);
  bedShape.lineTo(0.0, 0.36);
  bedShape.lineTo(0.18, 0.40);
  bedShape.lineTo(0.36, 0.35);
  bedShape.lineTo(0.56, 0.39);
  bedShape.lineTo(0.74, 0.34);
  bedShape.lineTo(0.88, 0);
  bedShape.closePath();

  const heroBedLength = 21.8;
  const bedGeo = new THREE.ExtrudeGeometry(bedShape, {
    depth: heroBedLength,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  bedGeo.translate(0, 0, -heroBedLength * 0.5);
  reg.geometries.push(bedGeo);

  const pillarGeo = new THREE.BoxGeometry(0.25, 2.02, 0.25);
  const footingGeo = new THREE.BoxGeometry(0.44, 0.16, 0.44);
  const armGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.72, 8);
  armGeo.rotateZ(Math.PI * 0.5);
  const tireGeo = new THREE.TorusGeometry(0.36, 0.095, 12, 24);
  const treadGeo = new THREE.BoxGeometry(0.08, 0.11, 0.09);
  const tieGeo = new THREE.TorusGeometry(0.19, 0.017, 6, 18);
  tieGeo.rotateX(Math.PI * 0.5);
  const mulchRingGeo = new THREE.CylinderGeometry(0.64, 0.72, 0.055, 18);

  const fruitPts = [
    new THREE.Vector2(0.002, -0.145),
    new THREE.Vector2(0.074, -0.112),
    new THREE.Vector2(0.108, -0.02),
    new THREE.Vector2(0.100, 0.072),
    new THREE.Vector2(0.058, 0.132),
    new THREE.Vector2(0.002, 0.155),
  ];
  const fruitGeo = new THREE.LatheGeometry(fruitPts, 16);

  const bractShape = new THREE.Shape();
  bractShape.moveTo(0, 0);
  bractShape.quadraticCurveTo(0.036, 0.055, 0.012, 0.125);
  bractShape.quadraticCurveTo(-0.024, 0.058, 0, 0);
  const bractGeo = new THREE.ExtrudeGeometry(bractShape, {
    depth: 0.012,
    bevelEnabled: false,
  });
  bractGeo.translate(0, 0, -0.006);

  // Night blossom layered petal / sepal / stamen / pistil geometries
  const sepalShape = new THREE.Shape();
  sepalShape.moveTo(0, 0);
  sepalShape.quadraticCurveTo(0.022, 0.08, 0, 0.185);
  sepalShape.quadraticCurveTo(-0.022, 0.08, 0, 0);
  const sepalGeo = new THREE.ExtrudeGeometry(sepalShape, {
    depth: 0.006,
    bevelEnabled: false,
  });
  sepalGeo.translate(0, 0, -0.003);

  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.quadraticCurveTo(0.044, 0.065, 0.012, 0.165);
  petalShape.quadraticCurveTo(0, 0.185, -0.012, 0.165);
  petalShape.quadraticCurveTo(-0.044, 0.065, 0, 0);
  const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
    depth: 0.006,
    bevelEnabled: false,
  });
  petalGeo.translate(0, 0, -0.003);

  const stamenGeo = new THREE.CylinderGeometry(0.006, 0.003, 0.095, 5);
  stamenGeo.translate(0, 0.048, 0);
  const pistilGeo = new THREE.CylinderGeometry(0.018, 0.009, 0.15, 7);

  const bulbGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const haloGeo = new THREE.SphereGeometry(0.25, 10, 8);
  const socketGeo = new THREE.CylinderGeometry(0.030, 0.038, 0.055, 8);

  reg.geometries.push(
    pillarGeo,
    footingGeo,
    armGeo,
    tireGeo,
    treadGeo,
    tieGeo,
    mulchRingGeo,
    fruitGeo,
    bractGeo,
    sepalGeo,
    petalGeo,
    stamenGeo,
    pistilGeo,
    bulbGeo,
    haloGeo,
    socketGeo
  );

  // 4. Build 6 Long Hero Rows × 5 Trellises = 30 High-Detail Botanical Trellises!
  // Plus Irrigation Channels running between row pairs!
  const rowXs = [-8.5, -5.1, -1.7, 1.7, 5.1, 8.5];
  const pillarZs = [-8.6, -4.3, 0.0, 4.3, 8.6];
  const canopies: THREE.Group[] = [];
  const ledStrings: LedStringData[] = [];
  const warmLights: THREE.PointLight[] = [];
  const bucket: GlobalAreoleBucket = {
    matrices: [],
    spineMatrices: [],
    aerialRootMatrices: [],
  };
  let totalHeroFruits = 0;
  let totalHeroBlossoms = 0;

  // Water-filled irrigation channels running between bed pairs
  const channelXs = [-6.8, 0.0, 6.8];
  const channelWaterGeo = new THREE.PlaneGeometry(0.86, heroBedLength + 0.6);
  channelWaterGeo.rotateX(-Math.PI * 0.5);
  const bankGeo = new THREE.BoxGeometry(0.22, 0.10, heroBedLength + 0.8);
  reg.geometries.push(channelWaterGeo, bankGeo);
  for (const cx of channelXs) {
    const water = addMesh(reg, channelWaterGeo, waterChannelPair, false, true, false);
    water.position.set(cx, 0.05, 0);
    root.add(water);
    for (const side of [-1, 1] as const) {
      const bank = addMesh(reg, bankGeo, walkwayPair, false, true, false);
      bank.position.set(cx + side * 0.52, 0.06, 0);
      root.add(bank);
    }
  }

  const borderGeo = new THREE.CylinderGeometry(0.036, 0.036, heroBedLength, 7);
  borderGeo.rotateX(Math.PI * 0.5);
  const pipeGeo = new THREE.CylinderGeometry(0.025, 0.025, heroBedLength - 0.3, 7);
  pipeGeo.rotateX(Math.PI * 0.5);
  reg.geometries.push(borderGeo, pipeGeo);

  rowXs.forEach((rx, rIdx) => {
    const bed = addMesh(reg, bedGeo, soilBedPair, true, true, false);
    bed.position.set(rx, 0.04, 0);
    root.add(bed);

    for (const side of [-1, 1] as const) {
      const bTrim = addMesh(reg, borderGeo, bambooPair, false, true, false);
      bTrim.position.set(rx + side * 0.88, 0.075, 0);
      root.add(bTrim);
    }
    const pipe = addMesh(reg, pipeGeo, pipePair, false, true, false);
    pipe.position.set(rx + 0.42, 0.40, 0);
    root.add(pipe);

    pillarZs.forEach((pz, pIdx) => {
      // Closest front-center rows get ultra-high-poly areoles, spines, roots & twin blossoms!
      const isUltraHero = Math.abs(rx) <= 5.5 && pz >= -4.8;
      const { group: trellis, canopySway, fruitCount, blossomCount } =
        buildDragonFruitTrellis(
          reg,
          {
            concretePair,
            tirePair,
            jutePair,
            rootPair,
            strawPair,
            vinePairs,
            fruitBodyPair,
            fruitBractPair,
            fruitBractTipPair,
            sepalPair,
            petalOuterPair,
            petalInnerPair,
            stamenPair,
            pistilPair,
            pillarGeo,
            footingGeo,
            armGeo,
            tireGeo,
            treadGeo,
            tieGeo,
            mulchRingGeo,
            fruitGeo,
            bractGeo,
            sepalGeo,
            petalGeo,
            stamenGeo,
            pistilGeo,
          },
          bucket,
          new THREE.Vector3(rx, 0.37, pz),
          rIdx * 10 + pIdx + 1,
          isUltraHero
        );
      root.add(trellis);
      canopies.push(canopySway);
      totalHeroFruits += fruitCount;
      totalHeroBlossoms += blossomCount;
    });

    // Overhead warm yellow LED bulb strings spanning full length of each row!
    const ledData = buildLedBulbString(
      reg,
      -10.75,
      10.75,
      rx,
      polePair,
      wirePair,
      bulbMat,
      haloMat,
      bulbGeo,
      haloGeo,
      socketGeo,
      15
    );
    root.add(ledData.swayGroup.parent!);
    ledStrings.push(ledData);
  });

  // Flush collected high-poly Areole nodes, Spine clusters & Aerial Clinging Roots to GPU via InstancedMesh!
  if (bucket.matrices.length > 0) {
    const areoleGeo = new THREE.SphereGeometry(0.015, 5, 5);
    const areoleInst = addInstanced(
      reg,
      areoleGeo,
      areolePair,
      bucket.matrices.length,
      'Cactus_AreoleNodes',
      false,
      false
    );
    bucket.matrices.forEach((m, i) => areoleInst.setMatrixAt(i, m));
    areoleInst.instanceMatrix.needsUpdate = true;
    areoleInst.computeBoundingSphere();
    root.add(areoleInst);
  }
  if (bucket.spineMatrices.length > 0) {
    const spineGeo = new THREE.ConeGeometry(0.005, 0.042, 4);
    spineGeo.translate(0, 0.021, 0);
    const spineInst = addInstanced(
      reg,
      spineGeo,
      spinePair,
      bucket.spineMatrices.length,
      'Cactus_SpineClusters',
      false,
      false
    );
    bucket.spineMatrices.forEach((m, i) => spineInst.setMatrixAt(i, m));
    spineInst.instanceMatrix.needsUpdate = true;
    spineInst.computeBoundingSphere();
    root.add(spineInst);
  }
  if (bucket.aerialRootMatrices.length > 0) {
    const aerialGeo = new THREE.CylinderGeometry(0.008, 0.003, 0.24, 5);
    aerialGeo.translate(0, 0.12, 0);
    const rootInst = addInstanced(
      reg,
      aerialGeo,
      rootPair,
      bucket.aerialRootMatrices.length,
      'Cactus_AerialClingingRoots',
      false,
      false
    );
    bucket.aerialRootMatrices.forEach((m, i) => rootInst.setMatrixAt(i, m));
    rootInst.instanceMatrix.needsUpdate = true;
    rootInst.computeBoundingSphere();
    root.add(rootInst);
  }

  // Warm ambient point light pools bathing the hero rows & farmer
  const lightSpecs: Array<[number, number, number, number, number]> = [
    [-6.8, 3.3, 2.0, 12.5, 16.0],
    [-1.7, 3.2, 4.0, 11.5, 14.5],
    [1.7, 3.2, -3.2, 12.0, 16.0],
    [6.8, 3.3, 1.5, 12.5, 16.0],
    [0.15, 2.8, 5.2, 9.5, 10.5], // Cozy hero light on farmer & nearest blossoming trellis!
  ];
  for (const [lx, ly, lz, intensity, distance] of lightSpecs) {
    const pt = new THREE.PointLight('#FFC95E', intensity, distance, 1.45);
    pt.position.set(lx, ly, lz);
    root.add(pt);
    warmLights.push(pt);
  }

  // 5. Vast Miles-Wide Instanced Orchard Continuation Rows Stretching to the Horizon!
  const farRowXs: number[] = [];
  for (let x = -49.3; x <= 49.31; x += 3.4) {
    farRowXs.push(Number(x.toFixed(2)));
  }
  const farPillarZs: number[] = [];
  for (let z = -86; z <= 30.2; z += 4.3) {
    farPillarZs.push(Number(z.toFixed(2)));
  }

  const distSites: Array<{ x: number; z: number; yaw: number; sc: number }> = [];
  const distRng = mulberry32(4242);
  const distBedStrips: Array<{ x: number; z: number; len: number }> = [];

  for (const fx of farRowXs) {
    const inHeroX = Math.abs(fx) <= 9.8;
    if (!inHeroX) {
      distBedStrips.push({ x: fx, z: -28, len: 118 });
    } else {
      distBedStrips.push({ x: fx, z: -49.5, len: 75 });
      distBedStrips.push({ x: fx, z: 21.0, len: 19 });
    }
    for (const fz of farPillarZs) {
      const inHeroCore = Math.abs(fx) <= 9.8 && fz >= -10.8 && fz <= 10.8;
      if (inHeroCore) continue;
      // Gently taper edge density at very extreme corners for natural oval plantation
      if (Math.hypot(fx * 1.15, fz + 24) > 74) continue;
      distSites.push({
        x: fx,
        z: fz,
        yaw: distRng() * Math.PI * 2,
        sc: 0.92 + distRng() * 0.16,
      });
    }
  }

  // Instanced distant raised soil beds
  const dBedGeo = new THREE.BoxGeometry(1.48, 0.34, 1);
  const dBedInst = addInstanced(
    reg,
    dBedGeo,
    soilBedPair,
    distBedStrips.length,
    'DistantOrchard_SoilBeds',
    false,
    true
  );
  const _dummy = new THREE.Object3D();
  distBedStrips.forEach((b, i) => {
    _dummy.position.set(b.x, 0.17, b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, b.len);
    _dummy.updateMatrix();
    dBedInst.setMatrixAt(i, _dummy.matrix);
  });
  dBedInst.instanceMatrix.needsUpdate = true;
  dBedInst.computeBoundingSphere();
  root.add(dBedInst);

  // Instanced distant concrete pillars, tires, straw mulch +
  // 8 UNIQUE fluted 3-winged dragon fruit cactus plant archetypes (NO mushroom blobs!)
  const dCount = distSites.length;
  const dPillarInst = addInstanced(
    reg,
    new THREE.BoxGeometry(0.24, 2.1, 0.24),
    concretePair,
    dCount,
    'DistantOrchard_Pillars'
  );
  const dTireGeo = new THREE.TorusGeometry(0.36, 0.09, 6, 12);
  dTireGeo.rotateX(Math.PI * 0.5);
  const dTireInst = addInstanced(reg, dTireGeo, tirePair, dCount, 'DistantOrchard_Tires');
  const dMulchInst = addInstanced(
    reg,
    mulchRingGeo,
    strawPair,
    dCount,
    'DistantOrchard_StrawMulch'
  );

  // Build vertex-colored sculpted Dragon Fruit with lime-green crown bracts for distant rows
  const colorGeo = (src: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    const count = g.attributes.position.count;
    const c = new THREE.Color(hex);
    const arr = new Float32Array(count * 3);
    for (let k = 0; k < count; k++) {
      arr[k * 3] = c.r;
      arr[k * 3 + 1] = c.g;
      arr[k * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (!g.attributes.normal) g.computeVertexNormals();
    // Drop UVs if inconsistent across merged parts
    g.deleteAttribute('uv');
    return g;
  };
  const dFruitParts: THREE.BufferGeometry[] = [];
  const dFruitBody = colorGeo(fruitGeo, '#EE247E');
  dFruitParts.push(dFruitBody);
  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI * 2;
    const br = colorGeo(bractGeo, '#8AD83E');
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(ang) * 0.092, b % 2 === 0 ? 0.03 : -0.03, Math.sin(ang) * 0.092),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.30, -ang + Math.PI * 0.5, -0.78)),
      new THREE.Vector3(1.12, 1.12, 1.12)
    );
    br.applyMatrix4(m);
    dFruitParts.push(br);
  }
  const dFruitGeo = mergeGeometries(dFruitParts, false)!;
  dFruitParts.forEach((p) => p.dispose());

  // Build vertex-colored simple white-and-gold night blossom for distant rows
  const dBlossomParts: THREE.BufferGeometry[] = [];
  for (let p = 0; p < 6; p++) {
    const ang = (p / 6) * Math.PI * 2;
    const pet = colorGeo(petalGeo, '#FFF6E0');
    pet.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(0, 0, 0),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0.82, ang, 0, 'YXZ')),
        new THREE.Vector3(1.05, 1.05, 1.05)
      )
    );
    dBlossomParts.push(pet);
  }
  const dCore = colorGeo(new THREE.SphereGeometry(0.055, 6, 6), '#F7CE48');
  dBlossomParts.push(dCore);
  const dBlossomGeo = mergeGeometries(dBlossomParts, false)!;
  dBlossomParts.forEach((p) => p.dispose());

  // Build 8 distinct fluted Hylocereus dragon fruit plant archetypes
  // (varying vine count 7..16, asymmetry, droop depth, width, climbing stems & exact fruit anchors!)
  interface PlantArchetype {
    geo: THREE.BufferGeometry;
    fruitAnchors: Array<{ x: number; y: number; z: number; ang: number }>;
    blossomAnchors: Array<{ x: number; y: number; z: number; ang: number }>;
  }
  const ARCHETYPE_COUNT = 8;
  const archetypes: PlantArchetype[] = [];
  for (let aIdx = 0; aIdx < ARCHETYPE_COUNT; aIdx++) {
    const aRng = mulberry32(7100 + aIdx * 137);
    const parts: THREE.BufferGeometry[] = [];
    const fruitAnchors: Array<{ x: number; y: number; z: number; ang: number }> = [];
    const blossomAnchors: Array<{ x: number; y: number; z: number; ang: number }> = [];

    // 3 or 4 climbing fluted 3-winged stems climbing from soil bed (-1.92) up to tire (0.0)
    const climbCount = aIdx % 3 === 0 ? 3 : 4;
    for (let s = 0; s < climbCount; s++) {
      const ang = (s / climbCount) * Math.PI * 2 + (aRng() - 0.5) * 0.4;
      const r = 0.145;
      const climbCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * (r + 0.05), -1.94, Math.sin(ang) * (r + 0.05)),
        new THREE.Vector3(Math.cos(ang + 0.08) * r, -1.25, Math.sin(ang + 0.08) * r),
        new THREE.Vector3(Math.cos(ang - 0.06) * r, -0.58, Math.sin(ang - 0.06) * r),
        new THREE.Vector3(Math.cos(ang) * 0.18, 0.04, Math.sin(ang) * 0.18),
      ]);
      const sg = buildFlutedHylocereusStemGeo(climbCurve, 0.056, 7, 9, 3.0, false, undefined, 4, 0.18);
      const nonIdx = sg.toNonIndexed();
      nonIdx.deleteAttribute('uv');
      sg.dispose();
      parts.push(nonIdx);
    }

    // Draping fluted umbrella cactus vines (distinct profile per archetype!)
    const vineCounts = [7, 10, 14, 9, 16, 12, 11, 15];
    const vc = vineCounts[aIdx];
    const clumpBias = aRng() * Math.PI * 2;
    const isWide = aIdx % 2 === 0;
    const isDroopy = aIdx === 2 || aIdx === 4 || aIdx === 7;
    const isCompact = aIdx === 0 || aIdx === 3;

    for (let v = 0; v < vc; v++) {
      const baseAng = (v / vc) * Math.PI * 2;
      const ang = baseAng + Math.sin(baseAng - clumpBias) * (0.12 + aRng() * 0.16) + (aRng() - 0.5) * 0.25;
      const isOuter = v % 3 !== 0;
      const reachBase = isCompact ? 0.58 : isWide ? 0.88 : 0.74;
      const reach = (isOuter ? reachBase : reachBase * 0.78) + (aRng() - 0.3) * 0.36;
      const dropBase = isDroopy ? -0.92 : isCompact ? -0.36 : -0.62;
      const drapeDrop = (isOuter ? dropBase : dropBase * 0.48) + (aRng() - 0.5) * 0.32;
      const archH = (isCompact ? 0.18 : 0.26) + aRng() * 0.30;

      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const tx = -dz * (aRng() - 0.5) * 0.28;
      const tz = dx * (aRng() - 0.5) * 0.28;

      const drapeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dx * 0.13, 0.02, dz * 0.13),
        new THREE.Vector3(dx * 0.40, archH, dz * 0.40),
        new THREE.Vector3(dx * (reach * 0.78) + tx * 0.4, archH * 0.26, dz * (reach * 0.78) + tz * 0.4),
        new THREE.Vector3(dx * reach + tx, drapeDrop, dz * reach + tz),
      ]);
      const vg = buildFlutedHylocereusStemGeo(
        drapeCurve,
        (isOuter ? 0.056 : 0.050) * (0.86 + aRng() * 0.28),
        7,
        9,
        3.0,
        false,
        undefined,
        5,
        (aRng() - 0.5) * 0.4
      );
      const nonIdx = vg.toNonIndexed();
      nonIdx.deleteAttribute('uv');
      vg.dispose();
      parts.push(nonIdx);

      // Record exact outer vine tip fruit anchor & blossom anchor
      const fp = drapeCurve.getPointAt(0.76 + aRng() * 0.20);
      fruitAnchors.push({ x: fp.x + dx * 0.06, y: fp.y - 0.06, z: fp.z + dz * 0.06, ang });
      if (v % 3 === 1) {
        const bp = drapeCurve.getPointAt(0.68 + aRng() * 0.20);
        blossomAnchors.push({ x: bp.x + dx * 0.08, y: bp.y + 0.04, z: bp.z + dz * 0.08, ang });
      }
    }

    const merged = mergeGeometries(parts, false)!;
    parts.forEach((p) => p.dispose());
    archetypes.push({ geo: merged, fruitAnchors, blossomAnchors });
  }

  // Assign each of the 782 distant plants a unique archetype, scale, tilt, tint, fruit load (0–9) & blossoms!
  type PlacedDistSite = {
    x: number;
    z: number;
    yaw: number;
    sc: number;
    sx: number;
    sy: number;
    sz: number;
    tireY: number;
  };
  const archBuckets: Array<PlacedDistSite[]> = Array.from({ length: ARCHETYPE_COUNT }, () => []);
  const fruitPlacements: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number }> = [];
  const blossomPlacements: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number }> = [];

  const vineTintPalette = [
    new THREE.Color('#FFFFFF'),
    new THREE.Color('#E6F5DE'),
    new THREE.Color('#D4E8CB'),
    new THREE.Color('#F2FCD8'),
    new THREE.Color('#CBE2C5'),
  ];

  distSites.forEach((st, i) => {
    const aIdx = Math.floor(distRng() * ARCHETYPE_COUNT);
    const sx = st.sc * (0.82 + distRng() * 0.36);
    const sy = st.sc * (0.80 + distRng() * 0.36);
    const sz = st.sc * (0.82 + distRng() * 0.36);
    const cosY = Math.cos(st.yaw);
    const sinY = Math.sin(st.yaw);
    const arch = archetypes[aIdx];

    // Grounded pillar, black tire & straw mulch matched to plant height
    const pillarY = 1.05 * sy + 0.20;
    const tireY = 2.08 * sy + 0.22;
    archBuckets[aIdx].push({ ...st, sx, sy, sz, tireY });

    _dummy.position.set(st.x, pillarY, st.z);
    _dummy.rotation.set(0, st.yaw, 0);
    _dummy.scale.set(st.sc * 0.96, sy, st.sc * 0.96);
    _dummy.updateMatrix();
    dPillarInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(st.x, tireY, st.z);
    _dummy.scale.set(sx * 0.96, sy, sz * 0.96);
    _dummy.updateMatrix();
    dTireInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(st.x, 0.36, st.z);
    _dummy.scale.set(0.88 + distRng() * 0.24, 1.0, 0.88 + distRng() * 0.24);
    _dummy.updateMatrix();
    dMulchInst.setMatrixAt(i, _dummy.matrix);

    // Weighted organic fruit count per plant: some 0–1 (young), many 2–5, some 6–9 (heavily loaded!)
    const loadRoll = distRng();
    const maxAvail = arch.fruitAnchors.length;
    const desiredFruits =
      loadRoll < 0.08
        ? 0
        : loadRoll < 0.26
          ? 1 + Math.floor(distRng() * 2)
          : loadRoll < 0.68
            ? 3 + Math.floor(distRng() * 3)
            : 6 + Math.floor(distRng() * 4);
    const fCount = Math.min(maxAvail, desiredFruits);
    const plantSizeBias = 0.78 + distRng() * 0.42;

    // Shuffle anchors deterministically using index offset
    const used = new Set<number>();
    for (let f = 0; f < fCount; f++) {
      let idx = Math.floor(distRng() * maxAvail);
      while (used.has(idx) && used.size < maxAvail) idx = (idx + 1) % maxAvail;
      used.add(idx);
      const ap = arch.fruitAnchors[idx];
      const lx = ap.x * sx;
      const ly = ap.y * sy;
      const lz = ap.z * sz;
      const wx = st.x + lx * cosY + lz * sinY;
      const wy = tireY + ly;
      const wz = st.z - lx * sinY + lz * cosY;
      fruitPlacements.push({
        x: wx,
        y: wy,
        z: wz,
        rx: (distRng() - 0.5) * 0.32,
        ry: st.yaw + ap.ang,
        rz: (distRng() - 0.5) * 0.32,
        s: Math.min(1.52, Math.max(0.64, plantSizeBias * (0.72 + distRng() * 0.64))),
      });
    }

    // Occasional white-and-gold night blossoms on distant dragon fruit plants!
    if (distRng() < 0.42 && arch.blossomAnchors.length > 0) {
      const bCount = distRng() < 0.68 ? 1 : 2;
      for (let b = 0; b < Math.min(bCount, arch.blossomAnchors.length); b++) {
        const bp = arch.blossomAnchors[Math.floor(distRng() * arch.blossomAnchors.length)];
        const lx = bp.x * sx;
        const ly = bp.y * sy;
        const lz = bp.z * sz;
        blossomPlacements.push({
          x: st.x + lx * cosY + lz * sinY,
          y: tireY + ly,
          z: st.z - lx * sinY + lz * cosY,
          rx: 0.52,
          ry: -(st.yaw + bp.ang) + Math.PI * 0.5,
          rz: -0.75,
          s: 0.85 + distRng() * 0.42,
        });
      }
    }
  });

  // Store per-archetype InstancedMeshes with exact matched transforms & subtle green tint variations!
  archBuckets.forEach((sites, aIdx) => {
    if (sites.length === 0) return;
    const im = addInstanced(
      reg,
      archetypes[aIdx].geo,
      distCanopyPair,
      sites.length,
      `DistantOrchard_DragonCactus_${aIdx}`,
      false,
      true
    );
    const tRng = mulberry32(5500 + aIdx * 41);
    sites.forEach((st, idx) => {
      _dummy.position.set(st.x, st.tireY, st.z);
      _dummy.rotation.set(0, st.yaw, 0);
      _dummy.scale.set(st.sx, st.sy, st.sz);
      _dummy.updateMatrix();
      im.setMatrixAt(idx, _dummy.matrix);
      im.setColorAt(idx, vineTintPalette[Math.floor(tRng() * vineTintPalette.length)]);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  });

  // Distant sculpted magenta Dragon Fruits with lime-green bracts (varied count & size!)
  const dFruitInst = addInstanced(
    reg,
    dFruitGeo,
    distFruitPair,
    Math.max(1, fruitPlacements.length),
    'DistantOrchard_Fruits',
    false,
    false
  );
  fruitPlacements.forEach((fp, i) => {
    _dummy.position.set(fp.x, fp.y, fp.z);
    _dummy.rotation.set(fp.rx, fp.ry, fp.rz);
    _dummy.scale.setScalar(fp.s);
    _dummy.updateMatrix();
    dFruitInst.setMatrixAt(i, _dummy.matrix);
  });
  dFruitInst.instanceMatrix.needsUpdate = true;
  dFruitInst.computeBoundingSphere();
  root.add(dFruitInst);

  // Distant creamy-white & gold night blossoms
  if (blossomPlacements.length > 0) {
    const dBlossomInst = addInstanced(
      reg,
      dBlossomGeo,
      distFruitPair,
      blossomPlacements.length,
      'DistantOrchard_Blossoms',
      false,
      false
    );
    blossomPlacements.forEach((bp, i) => {
      _dummy.position.set(bp.x, bp.y, bp.z);
      _dummy.rotation.set(bp.rx, bp.ry, bp.rz);
      _dummy.scale.setScalar(bp.s);
      _dummy.updateMatrix();
      dBlossomInst.setMatrixAt(i, _dummy.matrix);
    });
    dBlossomInst.instanceMatrix.needsUpdate = true;
    dBlossomInst.computeBoundingSphere();
    root.add(dBlossomInst);
  }

  // Physically grounded overhead wires, support poles & drop cords for distant LED strings!
  // Zero floating yellow dots!
  const dWireGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 5);
  dWireGeo.rotateX(Math.PI * 0.5);
  const dWireInst = addInstanced(
    reg,
    dWireGeo,
    wirePair,
    distBedStrips.length,
    'DistantOrchard_LedWires',
    false,
    false
  );
  const polePositions: Array<{ x: number; z: number }> = [];
  distBedStrips.forEach((b, i) => {
    _dummy.position.set(b.x, 3.36, b.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, b.len);
    _dummy.updateMatrix();
    dWireInst.setMatrixAt(i, _dummy.matrix);

    const poleStep = 17.2;
    const zMin = b.z - b.len * 0.5 + 1.0;
    const zMax = b.z + b.len * 0.5 - 1.0;
    for (let pz = zMin; pz <= zMax; pz += poleStep) {
      if (Math.hypot(b.x * 1.15, pz + 24) > 76) continue;
      polePositions.push({ x: b.x, z: pz });
    }
  });
  dWireInst.instanceMatrix.needsUpdate = true;
  dWireInst.computeBoundingSphere();
  root.add(dWireInst);

  if (polePositions.length > 0) {
    const dPoleGeo = new THREE.CylinderGeometry(0.048, 0.062, 3.4, 6);
    const dPoleInst = addInstanced(
      reg,
      dPoleGeo,
      polePair,
      polePositions.length,
      'DistantOrchard_LedPoles',
      false,
      false
    );
    polePositions.forEach((pp, i) => {
      _dummy.position.set(pp.x, 1.7, pp.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1.0);
      _dummy.updateMatrix();
      dPoleInst.setMatrixAt(i, _dummy.matrix);
    });
    dPoleInst.instanceMatrix.needsUpdate = true;
    dPoleInst.computeBoundingSphere();
    root.add(dPoleInst);
  }

  // Drop cords connecting every distant yellow LED bulb cleanly up to the overhead row wire!
  const dDropGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.22, 4);
  const dDropInst = addInstanced(
    reg,
    dDropGeo,
    wirePair,
    dCount,
    'DistantOrchard_LedDropCords',
    false,
    false
  );
  const dLedGeo = new THREE.SphereGeometry(0.088, 7, 6);
  reg.geometries.push(dLedGeo);
  const dLedInst = new THREE.InstancedMesh(dLedGeo, distLedMat, dCount);
  dLedInst.name = 'DistantOrchard_LedBeads';
  const dLedHalos: THREE.InstancedMesh = dLedInst;

  distSites.forEach((st, i) => {
    _dummy.position.set(st.x, 3.25, st.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1.0);
    _dummy.updateMatrix();
    dDropInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(st.x, 3.12, st.z);
    _dummy.scale.setScalar(0.92 + (i % 3) * 0.1);
    _dummy.updateMatrix();
    dLedInst.setMatrixAt(i, _dummy.matrix);
  });
  for (const im of [dPillarInst, dTireInst, dMulchInst, dDropInst, dLedInst]) {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  }

  // 6. Instanced Grass Tufts Bordering Raised Beds, Bunds & Farmland Paths
  const grassBladeGeo = new THREE.ConeGeometry(0.065, 0.34, 4);
  grassBladeGeo.translate(0, 0.17, 0);
  const grassCount = 520;
  const grassInst = addInstanced(
    reg,
    grassBladeGeo,
    grassTuftPair,
    grassCount,
    'Farmland_GrassTufts'
  );
  const gRng = mulberry32(9901);
  for (let i = 0; i < grassCount; i++) {
    let gx = 0;
    let gz = 0;
    if (i < 240) {
      // Clusters tucked along hero row edges & channel bunds
      const row = rowXs[Math.floor(gRng() * rowXs.length)];
      const side = gRng() > 0.5 ? 1 : -1;
      gx = row + side * (0.94 + gRng() * 0.38);
      gz = (gRng() - 0.5) * 23.0;
    } else {
      // Broad outer meadow tufts encircling orchard perimeter
      const ang = gRng() * Math.PI * 2;
      const rad = 14 + gRng() * 52;
      gx = Math.cos(ang) * rad;
      gz = Math.sin(ang) * rad - 16;
    }
    _dummy.position.set(gx, 0.02, gz);
    _dummy.rotation.set(
      (gRng() - 0.5) * 0.35,
      gRng() * Math.PI * 2,
      (gRng() - 0.5) * 0.35
    );
    _dummy.scale.set(0.75 + gRng() * 0.7, 0.65 + gRng() * 0.95, 0.75 + gRng() * 0.7);
    _dummy.updateMatrix();
    grassInst.setMatrixAt(i, _dummy.matrix);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  grassInst.computeBoundingSphere();
  root.add(grassInst);

  // 7. Bangladeshi Farmer Wearing Traditional Gamcha Tending the Hero Front Row!
  const farmer = buildBangladeshiFarmer(
    reg,
    fruitBodyPair,
    fruitBractPair,
    fruitBractTipPair,
    fruitGeo,
    bractGeo
  );
  farmer.group.position.set(-0.22, 0.06, 5.15);
  farmer.group.rotation.y = Math.PI * 0.44; // inspecting glowing magenta dragon fruits at x=1.7, z=4.3
  root.add(farmer.group);

  // 8. Dense Rural Bangladeshi Tree Lines: Mango, Jackfruit, Coconut Palm & Bamboo Groves!
  const sharedLobeGeo = new THREE.SphereGeometry(1, 12, 10);
  reg.geometries.push(sharedLobeGeo);

  // Hero swaying foreground/midground coconut palms
  const palmCrowns: THREE.Group[] = [];
  const palmSpecs: Array<[number, number, number, number, number, number]> = [
    [-12.8, -11.6, 8.2, 0.95, 0.35, 101],
    [-9.5, -14.8, 9.4, -0.55, 0.75, 102],
    [11.4, -12.8, 8.6, -0.75, 0.30, 103],
    [13.6, -6.4, 7.6, 0.65, -0.42, 104],
    [0.8, -16.8, 10.2, 0.70, 0.25, 105],
    [-14.8, -2.2, 7.4, 0.65, 0.28, 106],
    [16.2, -16.5, 9.8, -0.80, 0.45, 107],
    [-18.2, -18.5, 10.6, 0.72, 0.35, 108],
  ];
  for (const [px, pz, h, lx, lz, seed] of palmSpecs) {
    const { group: palm, crown } = buildPalmTree(
      reg,
      palmTrunkPair,
      palmFrondPairs,
      coconutPair,
      h,
      lx,
      lz,
      seed
    );
    palm.position.set(px, 0, pz);
    root.add(palm);
    palmCrowns.push(crown);
  }

  // Distinct Mango & Jackfruit orchard edge trees
  const mangoSpots: Array<[number, number, number, number, boolean]> = [
    [-14.6, 2.2, 1.05, 501, true],
    [15.0, 1.8, 1.12, 502, true],
    [-19.5, -9.8, 1.24, 503, false],
    [22.4, -13.5, 1.32, 504, false],
    [-28.0, -34.0, 1.55, 505, false],
    [28.5, -36.5, 1.62, 506, false],
    [-14.0, -48.0, 1.65, 507, false],
    [18.5, -52.0, 1.72, 508, false],
  ];
  for (const [mx, mz, sc, seed, withFruit] of mangoSpots) {
    const m = buildMangoTree(
      reg,
      treeTrunkPair,
      mangoCanopyPairs,
      mangoFruitPair,
      sharedLobeGeo,
      sc,
      seed,
      withFruit
    );
    m.position.set(mx, 0, mz);
    root.add(m);
  }

  const jackSpots: Array<[number, number, number, number]> = [
    [-15.2, -14.2, 1.08, 601],
    [16.2, -11.4, 1.16, 602],
    [-25.5, -24.5, 1.35, 603],
    [26.0, -25.8, 1.38, 604],
    [4.5, -49.5, 1.55, 605],
  ];
  for (const [jx, jz, sc, seed] of jackSpots) {
    const jf = buildJackfruitTree(
      reg,
      treeTrunkPair,
      jackfruitCanopyPairs,
      jackfruitPair,
      sharedLobeGeo,
      sc,
      seed
    );
    jf.position.set(jx, 0, jz);
    root.add(jf);
  }

  // Dense Instanced Bamboo Groves (tall segmented culms + node rings + feathered leaf tufts!)
  const bambooClusters: Array<[number, number, number]> = [
    [-18.8, 5.2, 12],
    [19.2, 6.4, 12],
    [-23.5, -18.0, 14],
    [24.5, -19.5, 14],
    [-34.0, -44.0, 16],
    [35.5, -46.0, 16],
    [-8.0, -64.0, 16],
    [14.0, -68.0, 16],
  ];
  const totalCulms = bambooClusters.reduce((acc, c) => acc + c[2], 0);
  const culmGeo = new THREE.CylinderGeometry(0.08, 0.12, 8.8, 7);
  culmGeo.translate(0, 4.4, 0);
  const nodeGeo = new THREE.TorusGeometry(0.105, 0.018, 5, 10);
  nodeGeo.rotateX(Math.PI * 0.5);
  const bLeafGeo = new THREE.ConeGeometry(0.55, 2.2, 5);
  bLeafGeo.scale(1.2, 1.0, 0.45);
  const culmInst = addInstanced(reg, culmGeo, bambooCulmPair, totalCulms, 'BambooGroves_Culms');
  const nodeInst = addInstanced(
    reg,
    nodeGeo,
    bambooNodePair,
    totalCulms * 3,
    'BambooGroves_Nodes'
  );
  const bLeafInst = addInstanced(
    reg,
    bLeafGeo,
    bambooLeafPair,
    totalCulms * 2,
    'BambooGroves_Leaves'
  );

  const bRng = mulberry32(3030);
  let cIdx = 0;
  for (const [bx, bz, cnt] of bambooClusters) {
    for (let k = 0; k < cnt; k++) {
      const ox = bx + (bRng() - 0.5) * 3.8;
      const oz = bz + (bRng() - 0.5) * 3.8;
      const hScale = 0.78 + bRng() * 0.55;
      const leanX = (bRng() - 0.5) * 0.18;
      const leanZ = (bRng() - 0.5) * 0.18;
      _dummy.position.set(ox, 0, oz);
      _dummy.rotation.set(leanX, bRng() * Math.PI * 2, leanZ);
      _dummy.scale.set(1.0, hScale, 1.0);
      _dummy.updateMatrix();
      culmInst.setMatrixAt(cIdx, _dummy.matrix);

      for (let nd = 0; nd < 3; nd++) {
        const ny = (1.9 + nd * 2.1) * hScale;
        _dummy.position.set(ox - Math.sin(leanZ) * ny, ny, oz + Math.sin(leanX) * ny);
        _dummy.rotation.set(leanX, 0, leanZ);
        _dummy.scale.setScalar(1.0 - nd * 0.08);
        _dummy.updateMatrix();
        nodeInst.setMatrixAt(cIdx * 3 + nd, _dummy.matrix);
      }

      for (let lf = 0; lf < 2; lf++) {
        const ly = (6.6 + lf * 1.45) * hScale;
        _dummy.position.set(ox - Math.sin(leanZ) * ly, ly, oz + Math.sin(leanX) * ly);
        _dummy.rotation.set(0.55 + lf * 0.3, bRng() * Math.PI * 2, 0.35);
        _dummy.scale.setScalar(0.85 + bRng() * 0.55);
        _dummy.updateMatrix();
        bLeafInst.setMatrixAt(cIdx * 2 + lf, _dummy.matrix);
      }
      cIdx++;
    }
  }
  for (const im of [culmInst, nodeInst, bLeafInst]) {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  }

  // Dense Distant Mixed Horizon Tree Line (Instanced rounded canopies + coconut silhouettes!)
  const horizonTreeCount = 115;
  const hTrunkInst = addInstanced(
    reg,
    new THREE.CylinderGeometry(0.32, 0.52, 4.2, 6),
    treeTrunkPair,
    horizonTreeCount,
    'HorizonTreeLine_Trunks'
  );
  const hCrownInst = addInstanced(
    reg,
    sharedLobeGeo,
    mangoCanopyPairs[0],
    horizonTreeCount,
    'HorizonTreeLine_Crowns'
  );
  const hRng = mulberry32(8881);
  for (let i = 0; i < horizonTreeCount; i++) {
    const ang = (i / horizonTreeCount) * Math.PI * 2 + (hRng() - 0.5) * 0.05;
    const rad = 58 + hRng() * 44;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad - 22;
    const sc = 0.9 + hRng() * 0.95;

    _dummy.position.set(tx, 2.0 * sc, tz);
    _dummy.rotation.set(0, hRng() * Math.PI * 2, 0);
    _dummy.scale.setScalar(sc);
    _dummy.updateMatrix();
    hTrunkInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(tx, 5.2 * sc, tz);
    _dummy.scale.set(2.8 * sc, 2.2 * sc + hRng() * 1.4, 2.6 * sc);
    _dummy.updateMatrix();
    hCrownInst.setMatrixAt(i, _dummy.matrix);
  }
  for (const im of [hTrunkInst, hCrownInst]) {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  }

  // 9. Distant Bangladeshi Village Homestead Clusters Nestled in the Tree Lines!
  const villageSpots: Array<[number, number, number, number]> = [
    [-36, -64, 0.25, 901],
    [4, -84, -0.18, 902],
    [42, -58, -0.45, 903],
  ];
  for (const [vx, vz, rot, seed] of villageSpots) {
    const village = buildVillageCluster(
      reg,
      villageWallPairs,
      hutRoofTinPair,
      hutRoofThatchPair,
      plinthPair,
      treeTrunkPair,
      strawPair,
      hutWinMat,
      seed
    );
    village.position.set(vx, 0, vz);
    village.rotation.y = rot;
    root.add(village);
  }

  // 10. Soft Drifting Twilight Fireflies Across the Expanded Glowing Orchard!
  const fireflyCount = 110;
  const ffGeo = new THREE.SphereGeometry(0.048, 6, 6);
  const ffMat = new THREE.MeshBasicMaterial({
    color: '#FFE97F',
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  reg.geometries.push(ffGeo);
  reg.materials.push(ffMat);
  const fireflies = new THREE.InstancedMesh(ffGeo, ffMat, fireflyCount);
  fireflies.name = 'DragonFarm_Fireflies';
  fireflies.frustumCulled = false;
  root.add(fireflies);

  const ffRng = mulberry32(2025);
  const ffSeeds = Array.from({ length: fireflyCount }, () => ({
    x: (ffRng() - 0.5) * 34.0,
    y: 0.65 + ffRng() * 3.4,
    z: (ffRng() - 0.5) * 36.0 - 6.0,
    spd: 0.45 + ffRng() * 0.9,
    ph: ffRng() * Math.PI * 2,
    s: 0.55 + ffRng() * 0.95,
  }));
  const dummy = new THREE.Object3D();

  // Keep counts referenced cleanly for debug inspection via userData
  root.userData.stats = {
    heroTrellises: canopies.length,
    distantTrellises: dCount,
    totalHeroFruits,
    totalHeroBlossoms,
    areoleNodes: bucket.matrices.length,
    spines: bucket.spineMatrices.length,
    aerialRoots: bucket.aerialRootMatrices.length,
  };

  // Shading switch helper
  const setShading = (mode: DragonFarmShadingMode) => {
    reg.shadingMode = mode;
    for (const item of reg.pairs) {
      item.mesh.material = mode === 'flat-cel' ? item.pair.toon : item.pair.pbr;
    }
  };

  const applyMood = (mood: DragonFarmMoodId) => {
    const m =
      DRAGON_FARM_MOOD_OPTIONS.find((x) => x.id === mood) ??
      DRAGON_FARM_MOOD_OPTIONS[0];
    sky.uniforms.uZenith.value.set(m.zenithHex);
    sky.uniforms.uMid.value.set(m.midHex);
    sky.uniforms.uHorizon.value.set(m.horizonHex);
    sky.stars.visible = mood !== 'golden-dusk';
    sky.moon.visible = true;
  };

  const applyLightVisibility = () => {
    const on = config.showLights;
    const mult = on ? config.lightIntensity : 0;
    bulbMat.emissiveIntensity = on ? 2.15 * config.lightIntensity : 0.0;
    bulbMat.color.set(on ? '#FFF088' : '#CFCBC2');
    distLedMat.color.set(on ? '#FFE06E' : '#58565E');
    dLedHalos.visible = on;
    haloMat.opacity = on ? Math.min(0.42, 0.26 * config.lightIntensity) : 0.0;
    ledStrings.forEach((ls) => {
      ls.haloMeshes.forEach((h) => {
        h.visible = on;
      });
    });
    warmLights.forEach((wl, idx) => {
      const base = idx === warmLights.length - 1 ? 9.5 : 12.2;
      wl.intensity = base * mult;
    });
  };

  const applyConfig = (next: DragonFarmConfig) => {
    const shadeChanged = next.shadingMode !== config.shadingMode;
    config = { ...next };
    if (shadeChanged) setShading(next.shadingMode);
    applyMood(next.mood);
    applyLightVisibility();
    fireflies.visible = next.showFireflies;
    farmer.basketGroup.visible = next.showBasket;
  };

  applyConfig(initialConfig);

  const update = (elapsed: number, _delta: number) => {
    const breeze = config.breezeStrength;

    canopies.forEach((c, idx) => {
      c.rotation.z = Math.sin(elapsed * 0.85 + idx * 0.7) * 0.024 * breeze;
      c.rotation.x = Math.cos(elapsed * 0.72 + idx * 0.5) * 0.018 * breeze;
    });

    palmCrowns.forEach((crown, idx) => {
      crown.rotation.z = Math.sin(elapsed * 0.68 + idx * 1.1) * 0.048 * breeze;
      crown.rotation.x = Math.cos(elapsed * 0.52 + idx * 0.8) * 0.032 * breeze;
    });

    ledStrings.forEach((ls, idx) => {
      ls.swayGroup.rotation.z = Math.sin(elapsed * 0.82 + idx * 0.9) * 0.016 * breeze;
      if (config.showLights) {
        const pulse = 1.0 + Math.sin(elapsed * 2.1 + idx * 1.3) * 0.05;
        ls.haloMeshes.forEach((h) => h.scale.setScalar(pulse));
      }
    });

    // Farmer tending animation
    farmer.rightArmPivot.rotation.set(
      -1.18 + Math.sin(elapsed * 1.15) * 0.14,
      0,
      -0.24 + Math.cos(elapsed * 0.85) * 0.08
    );
    farmer.leftArmPivot.rotation.set(
      -0.36 + Math.sin(elapsed * 0.9 + 1.0) * 0.08,
      0,
      0.16
    );
    farmer.headPivot.rotation.set(
      -0.08 + Math.sin(elapsed * 0.95) * 0.06,
      0.14 + Math.sin(elapsed * 0.6) * 0.09,
      0
    );
    const blinkCycle = elapsed % 3.8;
    const eyeScaleY = blinkCycle > 3.62 && blinkCycle < 3.76 ? 0.12 : 1.0;
    farmer.eyeMeshes.forEach((e) => {
      e.scale.y = eyeScaleY;
    });

    if (fireflies.visible) {
      for (let i = 0; i < fireflyCount; i++) {
        const sd = ffSeeds[i];
        dummy.position.set(
          sd.x + Math.sin(elapsed * sd.spd + sd.ph) * 0.42,
          sd.y + Math.sin(elapsed * sd.spd * 0.8 + sd.ph * 1.4) * 0.26,
          sd.z + Math.cos(elapsed * sd.spd * 0.7 + sd.ph) * 0.36
        );
        const tw = 0.65 + 0.5 * Math.sin(elapsed * 3.2 + sd.ph * 2.0);
        dummy.scale.setScalar(sd.s * tw);
        dummy.updateMatrix();
        fireflies.setMatrixAt(i, dummy.matrix);
      }
      fireflies.instanceMatrix.needsUpdate = true;
    }
  };

  update(0, 0);

  return {
    root,
    applyConfig,
    update,
    setExportPBRMode(enabled: boolean) {
      setShading(enabled ? 'soft-matte' : config.shadingMode);
    },
    dispose() {
      sky.dispose();
      reg.geometries.forEach((g) => g.dispose());
      reg.materials.forEach((m) => m.dispose());
      reg.textures.forEach((t) => t.dispose());
      ramp.dispose();
    },
  };
}
