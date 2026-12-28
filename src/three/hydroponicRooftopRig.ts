import * as THREE from 'three';
import type {
  HydroponicRooftopConfig,
  HydroPropId,
  HydroShirtId,
  HydroShotId,
} from '../types/studio';

// ============================================================================
// Seeded PRNG (deterministic every frame & export)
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
// Procedural Canvas Textures (zero external files / zero 404s)
// ============================================================================
function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function createConcreteRoofTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const rand = mulberry32(101);
  ctx.fillStyle = '#CCD2D7';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 720; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 2 + rand() * 14;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.065)' : 'rgba(92,108,124,0.055)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Expansion joints & subtle concrete roof slab grid
  ctx.strokeStyle = 'rgba(105, 118, 132, 0.30)';
  ctx.lineWidth = 2;
  for (let g = 0; g <= 512; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(512, g);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5.5, 4.5);
  tex.needsUpdate = true;
  return tex;
}

function createBrickPillarTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(202);
  ctx.fillStyle = '#D9CFC1';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : cw * 0.5;
    for (let k = -1; k <= cols; k++) {
      const shade = 0.88 + rand() * 0.22;
      ctx.fillStyle = `rgb(${Math.min(255, Math.round(186 * shade))},${Math.min(255, Math.round(86 * shade))},${Math.min(255, Math.round(62 * shade))})`;
      ctx.fillRect(k * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.needsUpdate = true;
  return tex;
}

function createBuildingFacadeTexture(
  baseHex: string,
  windowHex: string,
  ledgeHex: string,
  cols: number,
  rows: number,
  seed: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const rand = mulberry32(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);

  const rowH = 512 / rows;
  const colW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = r % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, r * rowH, 256, rowH);
    ctx.fillStyle = ledgeHex;
    ctx.fillRect(0, r * rowH + rowH * 0.14, 256, 4);

    for (let k = 0; k < cols; k++) {
      const wx = k * colW + colW * 0.20;
      const wy = r * rowH + rowH * 0.24;
      const ww = colW * 0.60;
      const wh = rowH * 0.50;
      ctx.fillStyle = 'rgba(28, 46, 66, 0.24)';
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      ctx.fillStyle = rand() > 0.84 ? '#FFF0BA' : windowHex;
      ctx.fillRect(wx, wy, ww, wh);
      // Dhaka window grill bars
      ctx.strokeStyle = 'rgba(42, 56, 70, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx + 2, wy + 2, ww - 4, wh - 4);
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh * 0.5);
      ctx.lineTo(wx + ww, wy + wh * 0.5);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createShadeNetTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = 'rgba(116, 206, 134, 0.26)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(64, 152, 86, 0.42)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.needsUpdate = true;
  return tex;
}

function createCocopeatTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rand = mulberry32(404);
  ctx.fillStyle = '#5B3A24';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 460; i++) {
    ctx.strokeStyle = rand() > 0.5 ? '#784E30' : '#3E2514';
    ctx.lineWidth = 1.5;
    const x = rand() * 128;
    const y = rand() * 128;
    const ang = rand() * Math.PI * 2;
    const len = 3 + rand() * 8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const rand = mulberry32(606);
  ctx.fillStyle = '#4B525A';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(20,25,30,0.08)';
    ctx.fillRect(rand() * 512, rand() * 256, 3, 3);
  }
  // Yellow edge stripes
  ctx.fillStyle = '#E8BE42';
  ctx.fillRect(0, 10, 512, 6);
  ctx.fillRect(0, 240, 512, 6);
  // Dashed white center divider
  ctx.fillStyle = '#EFF3F6';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x + 8, 125, 36, 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(9, 1);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// Geometry Utilities & Organic Plant Part Builders
// ============================================================================
function mergeNonIndexedSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let total = 0;
  const normalized = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    if (!ni.attributes.normal) ni.computeVertexNormals();
    total += ni.attributes.position.count;
    return ni;
  });
  const posArr = new Float32Array(total * 3);
  const nrmArr = new Float32Array(total * 3);
  let offset = 0;
  for (const ni of normalized) {
    const p = ni.attributes.position.array as Float32Array;
    const n = ni.attributes.normal.array as Float32Array;
    posArr.set(p, offset * 3);
    nrmArr.set(n, offset * 3);
    offset += ni.attributes.position.count;
    ni.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
  return merged;
}

function buildStrawberryGeometry(): THREE.LatheGeometry {
  // Plump heart-tapered berry (stem top y=+0.055, pointed tip y=-0.068)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0005, -0.068),
    new THREE.Vector2(0.016, -0.056),
    new THREE.Vector2(0.032, -0.036),
    new THREE.Vector2(0.044, -0.010),
    new THREE.Vector2(0.049, 0.018),
    new THREE.Vector2(0.044, 0.040),
    new THREE.Vector2(0.028, 0.053),
    new THREE.Vector2(0.001, 0.055),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

function buildSerratedLeafletGeometry(length = 0.145, width = 0.062): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(-width * 0.42, length * 0.14);
  s.lineTo(-width * 0.68, length * 0.12);
  s.lineTo(-width * 0.72, length * 0.30);
  s.lineTo(-width * 0.96, length * 0.35);
  s.lineTo(-width * 0.78, length * 0.56);
  s.lineTo(-width * 0.88, length * 0.64);
  s.lineTo(-width * 0.55, length * 0.80);
  s.lineTo(-width * 0.44, length * 0.88);
  s.lineTo(0, length);
  s.lineTo(width * 0.44, length * 0.88);
  s.lineTo(width * 0.55, length * 0.80);
  s.lineTo(width * 0.88, length * 0.64);
  s.lineTo(width * 0.78, length * 0.56);
  s.lineTo(width * 0.96, length * 0.35);
  s.lineTo(width * 0.72, length * 0.30);
  s.lineTo(width * 0.68, length * 0.12);
  s.lineTo(width * 0.42, length * 0.14);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.0038,
    bevelEnabled: false,
    curveSegments: 1,
  });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Natural folded midrib V-crease + arching droop along blade
    const vCrease = Math.abs(x) * 0.24;
    const droop = -(y * y) * 1.65;
    pos.setZ(i, z + vCrease + droop);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildTrifoliateLeafGeometry(): THREE.BufferGeometry {
  // Authentic 3-leaflet compound strawberry leaf with slender petiole stem
  const center = buildSerratedLeafletGeometry(0.132, 0.056);
  center.translate(0, 0.072, 0);

  const left = buildSerratedLeafletGeometry(0.105, 0.048);
  left.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(-0.008, 0.068, 0.002),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.10, 0.18, 0.88)),
      new THREE.Vector3(1, 1, 1)
    )
  );

  const right = buildSerratedLeafletGeometry(0.105, 0.048);
  right.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(0.008, 0.068, 0.002),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.10, -0.18, -0.88)),
      new THREE.Vector3(1, 1, 1)
    )
  );

  // Curved leaf petiole stalk from crown (0,0,0) to trifoliate hub (0,0.072,0)
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.036, 0.008),
    new THREE.Vector3(0, 0.075, 0.002),
  ]);
  const stalk = new THREE.TubeGeometry(stalkCurve, 5, 0.0046, 5, false);

  const merged = mergeNonIndexedSimple([center, left, right, stalk]);
  center.dispose();
  left.dispose();
  right.dispose();
  stalk.dispose();
  return merged;
}

function buildNetPotGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.044, 0.064),
    new THREE.Vector2(0.052, 0.068),
    new THREE.Vector2(0.052, 0.076),
    new THREE.Vector2(0.041, 0.076),
    new THREE.Vector2(0.033, 0.008),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.computeVertexNormals();
  return geo;
}

function buildHalfPipeGeometry(radius: number, length: number, frontHalf: boolean): THREE.CylinderGeometry {
  const start = frontHalf ? Math.PI * 0.5 : -Math.PI * 0.5;
  const geo = new THREE.CylinderGeometry(radius, radius, length, 18, 1, false, start, Math.PI);
  geo.rotateZ(Math.PI * 0.5);
  return geo;
}

// ============================================================================
// Controller Interface & Exported Factory
// ============================================================================
export interface HydroponicRooftopController {
  root: THREE.Group;
  applyConfig: (cfg: HydroponicRooftopConfig) => void;
  update: (elapsed: number, delta: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  getShotCamera: (shot: HydroShotId, tInShot: number) => {
    pos: THREE.Vector3;
    target: THREE.Vector3;
    fov: number;
  };
  dispose: () => void;
}

const STREET_Y = -15.0; // Ground level of Dhaka streetscape (5 stories below rooftop y=0)

export function createHydroponicRooftop(
  initialConfig: HydroponicRooftopConfig
): HydroponicRooftopController {
  const root = new THREE.Group();
  root.name = 'HydroponicRooftopRoot';

  let lastConfig: HydroponicRooftopConfig = { ...initialConfig };
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Procedural textures
  const concreteTex = track(createConcreteRoofTexture());
  const brickTex = track(createBrickPillarTexture());
  const shadeNetTex = track(createShadeNetTexture());
  const cocopeatTex = track(createCocopeatTexture());
  const asphaltTex = track(createAsphaltTexture());

  // Core Flat-Shaded / Matte-Satin Materials (zero harsh black outlines!)
  const concreteMat = track(
    new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.88, metalness: 0.02 })
  );
  const parapetMat = track(
    new THREE.MeshStandardMaterial({ color: '#EDE7DC', roughness: 0.86, metalness: 0.02 })
  );
  const parapetTrimMat = track(
    new THREE.MeshStandardMaterial({ color: '#C7694F', roughness: 0.82, metalness: 0.03 })
  );
  const drainGrateMat = track(
    new THREE.MeshStandardMaterial({ color: '#5A6773', roughness: 0.54, metalness: 0.36 })
  );
  const pvcWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: '#F1F5F8', roughness: 0.38, metalness: 0.04, side: THREE.DoubleSide })
  );
  const pvcCapMat = track(
    new THREE.MeshStandardMaterial({ color: '#D3DDE5', roughness: 0.44, metalness: 0.05 })
  );
  const frameSteelMat = track(
    new THREE.MeshStandardMaterial({ color: '#99A6B2', roughness: 0.42, metalness: 0.45 })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: '#39434E', roughness: 0.52, metalness: 0.38 })
  );
  const netPotBlackMat = track(
    new THREE.MeshStandardMaterial({ color: '#2A3038', roughness: 0.64, metalness: 0.08 })
  );
  const netPotClayMat = track(
    new THREE.MeshStandardMaterial({ color: '#B85D3E', roughness: 0.78, metalness: 0.02 })
  );
  const cocopeatMat = track(
    new THREE.MeshStandardMaterial({ map: cocopeatTex, roughness: 0.96, metalness: 0.0 })
  );
  const leafDarkMat = track(
    new THREE.MeshStandardMaterial({ color: '#217E3A', roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide })
  );
  const leafMidMat = track(
    new THREE.MeshStandardMaterial({ color: '#32A846', roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide })
  );
  const leafBrightMat = track(
    new THREE.MeshStandardMaterial({ color: '#5BC452', roughness: 0.66, metalness: 0.02, side: THREE.DoubleSide })
  );
  const stemMat = track(
    new THREE.MeshStandardMaterial({ color: '#2E913C', roughness: 0.72, metalness: 0.02 })
  );
  const berryMats = [
    track(
      new THREE.MeshStandardMaterial({
        color: '#E62B3B',
        roughness: 0.24,
        metalness: 0.06,
        emissive: '#3C060A',
        emissiveIntensity: 0.16,
      })
    ),
    track(
      new THREE.MeshStandardMaterial({
        color: '#C91D2E',
        roughness: 0.22,
        metalness: 0.06,
        emissive: '#300408',
        emissiveIntensity: 0.14,
      })
    ),
    track(
      new THREE.MeshStandardMaterial({
        color: '#EF5446',
        roughness: 0.28,
        metalness: 0.05,
        emissive: '#3A0A06',
        emissiveIntensity: 0.12,
      })
    ),
  ];
  const berrySeedMat = track(
    new THREE.MeshStandardMaterial({ color: '#FFE066', roughness: 0.45, metalness: 0.05 })
  );
  const flowerPetalMat = track(
    new THREE.MeshStandardMaterial({ color: '#FFFDF7', roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide })
  );
  const flowerCenterMat = track(
    new THREE.MeshStandardMaterial({ color: '#FFD038', roughness: 0.65, metalness: 0.04 })
  );
  const nutrientWaterMat = track(
    new THREE.MeshStandardMaterial({
      color: '#19D3F2',
      emissive: '#0C9BB8',
      emissiveIntensity: 0.52,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
    })
  );
  const tankPlasticMat = track(
    new THREE.MeshStandardMaterial({
      color: '#CFEFFF',
      roughness: 0.28,
      metalness: 0.04,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const rootWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: '#F5EFE3', roughness: 0.78, metalness: 0.0 })
  );
  const hoseBlueMat = track(
    new THREE.MeshStandardMaterial({
      color: '#46C7E8',
      roughness: 0.28,
      metalness: 0.05,
      transparent: true,
      opacity: 0.62,
    })
  );
  const xrayFrontCapMat = track(
    new THREE.MeshStandardMaterial({
      color: '#E9F4FA',
      roughness: 0.34,
      metalness: 0.05,
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide,
    })
  );

  const laundryMats = [
    track(new THREE.MeshStandardMaterial({ color: '#E84A5F', roughness: 0.88, side: THREE.DoubleSide })),
    track(new THREE.MeshStandardMaterial({ color: '#39A9DB', roughness: 0.88, side: THREE.DoubleSide })),
    track(new THREE.MeshStandardMaterial({ color: '#F7C948', roughness: 0.88, side: THREE.DoubleSide })),
    track(new THREE.MeshStandardMaterial({ color: '#F4F7FA', roughness: 0.88, side: THREE.DoubleSide })),
    track(new THREE.MeshStandardMaterial({ color: '#43B581', roughness: 0.88, side: THREE.DoubleSide })),
    track(new THREE.MeshStandardMaterial({ color: '#F07F3C', roughness: 0.88, side: THREE.DoubleSide })),
  ];
  const laundryLines: THREE.Mesh[] = [];

  // Shared Geometries
  const berryGeo = track(buildStrawberryGeometry());
  const trifoliateGeo = track(buildTrifoliateLeafGeometry());
  const miniLeafGeo = track(buildSerratedLeafletGeometry(0.068, 0.032));
  const netPotGeo = track(buildNetPotGeometry());
  const seedGeo = track(new THREE.OctahedronGeometry(0.0038, 0));
  const petalGeo = track(new THREE.SphereGeometry(0.015, 7, 5));
  petalGeo.scale(1.0, 0.22, 1.45);
  const flowerCenterGeo = track(new THREE.SphereGeometry(0.012, 8, 6));
  const soilMoundGeo = track(new THREE.SphereGeometry(0.041, 10, 7));
  soilMoundGeo.scale(1, 0.48, 1);

  const berrySeedOffsets: Array<[number, number, number]> = [];
  for (let row = 0; row < 5; row++) {
    const t = row / 4;
    const y = -0.044 + t * 0.082;
    const r =
      t < 0.25 ? 0.024 + t * 0.052 : t < 0.65 ? 0.038 + (t - 0.25) * 0.025 : 0.048 - (t - 0.65) * 0.032;
    const count = row === 0 ? 5 : 8;
    const phase = row * 0.42;
    for (let k = 0; k < count; k++) {
      const a = phase + (k / count) * Math.PI * 2;
      berrySeedOffsets.push([Math.cos(a) * (r + 0.002), y, Math.sin(a) * (r + 0.002)]);
    }
  }

  const sharedCalyxGeo = track(
    mergeNonIndexedSimple(
      Array.from({ length: 5 }, (_, i) => {
        const g = new THREE.ConeGeometry(0.012, 0.031, 4);
        const a = (i / 5) * Math.PI * 2;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(Math.cos(a) * 0.015, 0.053, Math.sin(a) * 0.015),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, -Math.PI * 0.42)),
          new THREE.Vector3(1, 1, 1)
        );
        g.applyMatrix4(m);
        return g;
      })
    )
  );
  const sharedSeedsGeo = track(
    mergeNonIndexedSimple(
      berrySeedOffsets.map(([x, y, z]) => {
        const g = seedGeo.clone();
        g.translate(x, y, z);
        return g;
      })
    )
  );
  const sharedFlowerPetalsGeo = track(
    mergeNonIndexedSimple(
      Array.from({ length: 5 }, (_, i) => {
        const g = petalGeo.clone();
        const a = (i / 5) * Math.PI * 2;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(Math.cos(a) * 0.022, 0.0, Math.sin(a) * 0.022),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, -a + Math.PI * 0.5, 0)),
          new THREE.Vector3(1, 1, 1)
        );
        g.applyMatrix4(m);
        return g;
      })
    )
  );

  // Build berry strictly attached to crownOrigin via a curved green pedicel stem!
  function createConnectedStrawberry(
    crownOrigin: THREE.Vector3,
    targetPos: THREE.Vector3,
    scale: number,
    matIdx: number,
    withSeeds: boolean,
    rotZ = 0,
    rotX = 0.08
  ): THREE.Group {
    const holder = new THREE.Group();

    const berry = new THREE.Group();
    berry.add(new THREE.Mesh(berryGeo, berryMats[matIdx % berryMats.length]));
    berry.add(new THREE.Mesh(sharedCalyxGeo, leafDarkMat));
    if (withSeeds) berry.add(new THREE.Mesh(sharedSeedsGeo, berrySeedMat));
    berry.scale.setScalar(scale);
    berry.position.copy(targetPos);
    berry.rotation.set(rotX, 0, rotZ);
    holder.add(berry);

    // Exact world-local top calyx point after berry rotation & scale
    const calyxTop = new THREE.Vector3(0, 0.056 * scale, 0)
      .applyEuler(new THREE.Euler(rotX, 0, rotZ))
      .add(targetPos);
    const mid1 = new THREE.Vector3(
      THREE.MathUtils.lerp(crownOrigin.x, calyxTop.x, 0.42),
      Math.max(crownOrigin.y, calyxTop.y) + 0.055,
      THREE.MathUtils.lerp(crownOrigin.z, calyxTop.z, 0.42)
    );
    const mid2 = new THREE.Vector3(
      THREE.MathUtils.lerp(crownOrigin.x, calyxTop.x, 0.82),
      Math.max(crownOrigin.y + 0.02, calyxTop.y + 0.036),
      THREE.MathUtils.lerp(crownOrigin.z, calyxTop.z, 0.82)
    );
    const pedicel = new THREE.CatmullRomCurve3([crownOrigin.clone(), mid1, mid2, calyxTop]);
    const stemMesh = new THREE.Mesh(track(new THREE.TubeGeometry(pedicel, 7, 0.0042, 5, false)), stemMat);
    holder.add(stemMesh);

    return holder;
  }

  function createConnectedFlower(
    crownOrigin: THREE.Vector3,
    targetPos: THREE.Vector3,
    scale: number,
    rotX = 0.72,
    rotZ = 0
  ): THREE.Group {
    const holder = new THREE.Group();
    const fl = new THREE.Group();
    const center = new THREE.Mesh(flowerCenterGeo, flowerCenterMat);
    center.scale.y = 0.55;
    fl.add(center);
    fl.add(new THREE.Mesh(sharedFlowerPetalsGeo, flowerPetalMat));
    fl.scale.setScalar(scale);
    fl.position.copy(targetPos);
    fl.rotation.set(rotX, 0, rotZ);
    holder.add(fl);

    const mid = new THREE.Vector3(
      (crownOrigin.x + targetPos.x) * 0.5,
      Math.max(crownOrigin.y, targetPos.y) + 0.02,
      (crownOrigin.z + targetPos.z) * 0.5
    );
    const stalk = new THREE.CatmullRomCurve3([crownOrigin.clone(), mid, targetPos.clone()]);
    holder.add(new THREE.Mesh(track(new THREE.TubeGeometry(stalk, 5, 0.0036, 4, false)), stemMat));
    return holder;
  }

  function createClothesline(width: number, seed: number, sag = 0.16): THREE.Group {
    const rand = mulberry32(seed);
    const g = new THREE.Group();
    const wire = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-width * 0.5, 0, 0),
      new THREE.Vector3(0, -sag, 0),
      new THREE.Vector3(width * 0.5, 0, 0),
    ]);
    g.add(new THREE.Mesh(track(new THREE.TubeGeometry(wire, 8, 0.012, 4, false)), darkMetalMat));
    const count = Math.max(3, Math.floor(width / 0.58));
    for (let i = 0; i < count; i++) {
      const u = 0.14 + (i / Math.max(1, count - 1)) * 0.72;
      const pt = wire.getPointAt(u);
      const cw = 0.28 + rand() * 0.20;
      const ch = 0.36 + rand() * 0.28;
      const cloth = new THREE.Mesh(
        track(new THREE.PlaneGeometry(cw, ch)),
        laundryMats[Math.floor(rand() * laundryMats.length)]
      );
      cloth.position.set(pt.x, pt.y - ch * 0.5, pt.z);
      g.add(cloth);
      laundryLines.push(cloth);
    }
    return g;
  }

  function createStrawberryPlantCluster(
    seed: number,
    berryCount: number,
    flowerCount: number,
    terraPot: boolean,
    berryScale = 1.0
  ): THREE.Group {
    const rand = mulberry32(seed);
    const plant = new THREE.Group();
    const plantScale = 0.80 + rand() * 0.44; // True organic per-plant size variation!
    const crownOrigin = new THREE.Vector3(0, 0.025, 0);

    const pot = new THREE.Mesh(netPotGeo, terraPot ? netPotClayMat : netPotBlackMat);
    pot.position.y = -0.052;
    plant.add(pot);

    const coco = new THREE.Mesh(soilMoundGeo, cocopeatMat);
    coco.position.y = 0.018;
    plant.add(coco);

    // 6–10 lush trifoliate serrated compound leaves radiating organically
    const leafMats = [leafDarkMat, leafMidMat, leafBrightMat];
    const leafTotal = 6 + Math.floor(rand() * 5);
    for (let i = 0; i < leafTotal; i++) {
      const a = (i / leafTotal) * Math.PI * 2 + (rand() - 0.5) * 0.48;
      const leaf = new THREE.Mesh(trifoliateGeo, leafMats[(i + Math.floor(rand() * 3)) % 3]);
      leaf.position.set(Math.cos(a) * 0.012, 0.024 + rand() * 0.016, Math.sin(a) * 0.012);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = a;
      leaf.rotation.x = 0.62 + rand() * 0.55;
      const ls = (0.76 + rand() * 0.46) * (i % 2 === 0 ? 1.0 : 0.88);
      leaf.scale.set(ls, ls, ls);
      plant.add(leaf);
    }

    // 1–2 trailing green runner vines draping naturally over the PVC pipe
    const runnerCount = rand() > 0.35 ? (rand() > 0.72 ? 2 : 1) : 0;
    for (let r = 0; r < runnerCount; r++) {
      const ra = Math.PI * 0.5 + (r === 0 ? -0.45 : 0.45) + (rand() - 0.5) * 0.65;
      const tipX = Math.cos(ra) * (0.14 + rand() * 0.05);
      const tipZ = Math.sin(ra) * (0.14 + rand() * 0.06);
      const runnerCurve = new THREE.CatmullRomCurve3([
        crownOrigin.clone(),
        new THREE.Vector3(tipX * 0.55, 0.055, tipZ * 0.55),
        new THREE.Vector3(tipX * 0.92, -0.04, tipZ * 0.92),
        new THREE.Vector3(tipX, -0.14 - rand() * 0.09, tipZ),
      ]);
      plant.add(new THREE.Mesh(track(new THREE.TubeGeometry(runnerCurve, 8, 0.0038, 4, false)), stemMat));
      const tip = runnerCurve.getPointAt(1);
      const sprout = new THREE.Mesh(miniLeafGeo, leafBrightMat);
      sprout.position.copy(tip);
      sprout.rotation.set(0.95, ra, 0.25);
      plant.add(sprout);
    }

    // Physically attached hanging strawberries via curved green pedicel stems!
    for (let i = 0; i < berryCount; i++) {
      const frontAngle = Math.PI * 0.5 + (i - (berryCount - 1) * 0.5) * 0.62 + (rand() - 0.5) * 0.32;
      const dist = 0.095 + rand() * 0.038;
      const targetPos = new THREE.Vector3(
        Math.cos(frontAngle) * dist,
        -0.062 - rand() * 0.042,
        Math.sin(frontAngle) * dist
      );
      const bs = berryScale * (0.78 + rand() * 0.42);
      plant.add(
        createConnectedStrawberry(
          crownOrigin,
          targetPos,
          bs,
          Math.floor(rand() * 3),
          bs >= 0.94,
          (rand() - 0.5) * 0.28,
          0.08 + (rand() - 0.5) * 0.16
        )
      );
    }

    // Physically attached white 5-petal flowers
    for (let i = 0; i < flowerCount; i++) {
      const a = Math.PI * 0.5 + (rand() - 0.5) * 1.65;
      const targetPos = new THREE.Vector3(
        Math.cos(a) * (0.068 + rand() * 0.046),
        0.088 + rand() * 0.048,
        Math.sin(a) * 0.082
      );
      plant.add(
        createConnectedFlower(crownOrigin, targetPos, 0.85 + rand() * 0.32, 0.68 + rand() * 0.35, (rand() - 0.5) * 0.4)
      );
    }

    plant.scale.setScalar(plantScale);
    plant.rotation.y = (rand() - 0.5) * 0.28;
    return plant;
  }

  // ==========================================================================
  // Cerulean Sky Dome, Fluffy Clouds & Soaring Bird Flocks
  // ==========================================================================
  const skyMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color('#2A94DC') },
        uMid: { value: new THREE.Color('#6AC4F5') },
        uHorizon: { value: new THREE.Color('#E3F4FF') },
      },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vWPos;
        void main() {
          float h = clamp(normalize(vWPos).y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, h));
          col = mix(col, uTop, smoothstep(0.28, 0.92, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(track(new THREE.SphereGeometry(180, 28, 18)), skyMat);
  skyDome.name = 'SkyDome_Dhaka';
  root.add(skyDome);

  const cloudMat = track(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.95, emissive: '#EAF6FF', emissiveIntensity: 0.22 })
  );
  const cloudsGroup = new THREE.Group();
  cloudsGroup.name = 'Clouds_Geometric';
  const cloudEntries: Array<{ grp: THREE.Group; baseX: number; speed: number }> = [];
  const cloudSpecs: Array<[number, number, number, number, number]> = [
    [-34, 22, -62, 1.7, 0.55],
    [4, 27, -68, 2.1, 0.42],
    [38, 21, -58, 1.55, 0.65],
    [-14, 18, -74, 1.35, 0.38],
    [24, 30, -76, 1.85, 0.48],
    [-46, 25, -48, 1.5, 0.52],
  ];
  for (const [cx, cy, cz, cs, speed] of cloudSpecs) {
    const cg = new THREE.Group();
    const puffs: Array<[number, number, number, number]> = [
      [0, 0.35, 0, 1.4],
      [-1.35, -0.05, 0.1, 1.0],
      [1.35, -0.08, -0.1, 1.05],
      [0.45, 0.55, 0.25, 0.95],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const m = new THREE.Mesh(track(new THREE.IcosahedronGeometry(pr, 1)), cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(1.18, 0.68, 0.85);
      cg.add(m);
    }
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(cs);
    cloudsGroup.add(cg);
    cloudEntries.push({ grp: cg, baseX: cx, speed });
  }
  root.add(cloudsGroup);

  // Stylized Flying Bird Flocks across the Dhaka sky
  const birdsGroup = new THREE.Group();
  birdsGroup.name = 'Sky_Birds';
  const birdMat = track(new THREE.MeshBasicMaterial({ color: '#2B3A4B', side: THREE.DoubleSide }));
  const birdEntries: Array<{ grp: THREE.Group; lWing: THREE.Mesh; rWing: THREE.Mesh; baseX: number; baseY: number; z: number; speed: number; phase: number }> = [];
  const wingGeo = track(new THREE.PlaneGeometry(0.42, 0.16));
  const flockCenters: Array<[number, number, number, number]> = [
    [-16, 12.5, -24, 1.8],
    [10, 15.0, -32, 1.4],
    [-4, 10.2, -18, 2.2],
  ];
  const birdRand = mulberry32(314);
  for (let f = 0; f < flockCenters.length; f++) {
    const [fx, fy, fz, fspd] = flockCenters[f];
    for (let b = 0; b < 7; b++) {
      const bg = new THREE.Group();
      const lWing = new THREE.Mesh(wingGeo, birdMat);
      lWing.position.x = -0.20;
      lWing.rotation.x = Math.PI * 0.5;
      const rWing = new THREE.Mesh(wingGeo, birdMat);
      rWing.position.x = 0.20;
      rWing.rotation.x = Math.PI * 0.5;
      bg.add(lWing, rWing);
      const bx = fx + (b - 3) * 1.15;
      const by = fy + Math.sin(b * 1.7) * 0.85;
      const bz = fz + (birdRand() - 0.5) * 3.5;
      bg.position.set(bx, by, bz);
      bg.scale.setScalar(0.75 + birdRand() * 0.5);
      birdsGroup.add(bg);
      birdEntries.push({
        grp: bg,
        lWing,
        rWing,
        baseX: bx,
        baseY: by,
        z: bz,
        speed: fspd * (0.9 + birdRand() * 0.25),
        phase: b * 0.75 + f * 1.9,
      });
    }
  }
  root.add(birdsGroup);

  // ==========================================================================
  // HERO RESIDENTIAL APARTMENT BUILDING (Grounded Firmly to Street y = -15.0!)
  // ==========================================================================
  const roofW = 22.0;
  const roofD = 18.0;
  const roofCenterZ = -1.2;
  const bldgH = Math.abs(STREET_Y); // 15.0m (5 residential stories!)

  const heroBuilding = new THREE.Group();
  heroBuilding.name = 'Hero_ApartmentBuilding';

  const heroFacadeTexF = track(createBuildingFacadeTexture('#EFE9DC', '#53738C', '#D6CEBE', 6, 5, 811));
  const heroFacadeTexS = track(createBuildingFacadeTexture('#E6DFD2', '#53738C', '#CEC5B4', 5, 5, 812));
  const heroFacadeMatF = track(new THREE.MeshStandardMaterial({ map: heroFacadeTexF, roughness: 0.88 }));
  const heroFacadeMatS = track(new THREE.MeshStandardMaterial({ map: heroFacadeTexS, roughness: 0.88 }));
  const heroBodyMat = track(new THREE.MeshStandardMaterial({ color: '#EAE3D6', roughness: 0.90 }));

  const buildingCore = new THREE.Mesh(
    track(new THREE.BoxGeometry(roofW - 0.4, bldgH - 0.5, roofD - 0.4)),
    [heroFacadeMatS, heroFacadeMatS, heroBodyMat, heroBodyMat, heroFacadeMatF, heroFacadeMatF]
  );
  buildingCore.position.set(0, -bldgH * 0.5 - 0.25, roofCenterZ);
  buildingCore.receiveShadow = true;
  heroBuilding.add(buildingCore);

  // Cornice belt moldings & ground-floor entry gate
  const terracottaBandMat = track(new THREE.MeshStandardMaterial({ color: '#C6684E', roughness: 0.86 }));
  for (const fy of [-3.2, -6.2, -9.2, -12.2]) {
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(roofW - 0.1, 0.26, roofD - 0.1)), terracottaBandMat);
    band.position.set(0, fy, roofCenterZ);
    heroBuilding.add(band);
  }
  const groundGate = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.4, 2.8, 0.28)),
    track(new THREE.MeshStandardMaterial({ color: '#2E4052', roughness: 0.58, metalness: 0.35 }))
  );
  groundGate.position.set(0, STREET_Y + 1.4, roofCenterZ + roofD * 0.5 - 0.18);
  heroBuilding.add(groundGate);

  // Protruding front & side balconies on Hero Building with railings & plants!
  const balSlabMat = track(new THREE.MeshStandardMaterial({ color: '#F3EFE7', roughness: 0.86 }));
  for (const floorY of [-3.2, -6.2, -9.2, -12.2]) {
    for (const bx of [-6.4, 0, 6.4]) {
      const bSlab = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.22, 1.35)), balSlabMat);
      bSlab.position.set(bx, floorY + 0.11, roofCenterZ + roofD * 0.5 + 0.48);
      heroBuilding.add(bSlab);
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.92, 0.08)), darkMetalMat);
      rail.position.set(bx, floorY + 0.68, roofCenterZ + roofD * 0.5 + 1.08);
      heroBuilding.add(rail);
      if ((bx + floorY) % 2 === 0) {
        const cl = createClothesline(3.2, 920 + Math.round(bx * 10 - floorY), 0.12);
        cl.position.set(bx, floorY + 1.72, roofCenterZ + roofD * 0.5 + 0.96);
        heroBuilding.add(cl);
      }
      // Small green balcony pot
      const bPot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.12, 0.22, 8)), netPotClayMat);
      bPot.position.set(bx - 1.35, floorY + 0.33, roofCenterZ + roofD * 0.5 + 0.72);
      heroBuilding.add(bPot);
      const bPlant = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.24, 0)), leafMidMat);
      bPlant.position.set(bx - 1.35, floorY + 0.58, roofCenterZ + roofD * 0.5 + 0.72);
      heroBuilding.add(bPlant);
    }
  }
  root.add(heroBuilding);

  // ==========================================================================
  // ZONE A: Expanded Dhaka Concrete Rooftop (22m × 18m) & Staircase House
  // ==========================================================================
  const zoneA = new THREE.Group();
  zoneA.name = 'ZoneA_RooftopForeground';

  const roofSlab = new THREE.Mesh(track(new THREE.BoxGeometry(roofW, 0.56, roofD)), concreteMat);
  roofSlab.position.set(0, -0.28, roofCenterZ);
  roofSlab.receiveShadow = true;
  zoneA.add(roofSlab);

  // Painted border walkways & central concrete path
  const trimTealMat = track(new THREE.MeshStandardMaterial({ color: '#399699', roughness: 0.78 }));
  const borderN = new THREE.Mesh(track(new THREE.BoxGeometry(roofW - 0.9, 0.016, 0.38)), trimTealMat);
  borderN.position.set(0, 0.008, roofCenterZ - roofD * 0.5 + 0.85);
  zoneA.add(borderN);
  const borderS = borderN.clone();
  borderS.position.set(0, 0.008, roofCenterZ + roofD * 0.5 - 0.85);
  zoneA.add(borderS);

  // Recessed side drainage channels with steel grates
  for (const sx of [-9.4, 9.4]) {
    const channel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.02, roofD - 1.4)),
      track(new THREE.MeshStandardMaterial({ color: '#4B5A68', roughness: 0.85 }))
    );
    channel.position.set(sx, 0.006, roofCenterZ);
    zoneA.add(channel);
    for (let z = roofCenterZ - roofD * 0.5 + 1.0; z <= roofCenterZ + roofD * 0.5 - 1.0; z += 0.42) {
      const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.022, 0.065)), drainGrateMat);
      bar.position.set(sx, 0.013, z);
      zoneA.add(bar);
    }
  }

  // Low perimeter parapet walls with terracotta trim & coping caps
  const pH = 0.96;
  const pT = 0.28;
  const addParapet = (w: number, d: number, x: number, z: number, height = pH) => {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(w, height, d)), parapetMat);
    wall.position.set(x, height * 0.5, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    zoneA.add(wall);
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.02, 0.14, d + 0.02)), parapetTrimMat);
    stripe.position.set(x, height - 0.18, z);
    zoneA.add(stripe);
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.08, 0.09, d + 0.08)), pvcCapMat);
    cap.position.set(x, height + 0.045, z);
    cap.castShadow = true;
    zoneA.add(cap);
  };
  addParapet(roofW, pT, 0, roofCenterZ - roofD * 0.5 + pT * 0.5);
  addParapet(pT, roofD, -roofW * 0.5 + pT * 0.5, roofCenterZ);
  addParapet(pT, roofD, roofW * 0.5 - pT * 0.5, roofCenterZ);
  // Keep front parapet slightly lower so low-angle 9:16 shots stay open & unobstructed
  addParapet(roofW, pT, 0, roofCenterZ + roofD * 0.5 - pT * 0.5, 0.42);

  // ==========================================================================
  // STAIRCASE HOUSE / সিঁড়ি ঘর (Concrete RCC Access Room + Overhead Water Tank)
  // ==========================================================================
  const stairHouse = new THREE.Group();
  stairHouse.name = 'Staircase_House_Sirighor';
  stairHouse.position.set(-7.45, 0, -6.9);

  const shW = 4.2;
  const shH = 3.15;
  const shD = 3.8;
  const shBody = new THREE.Mesh(track(new THREE.BoxGeometry(shW, shH, shD)), parapetMat);
  shBody.position.y = shH * 0.5;
  shBody.castShadow = true;
  shBody.receiveShadow = true;
  stairHouse.add(shBody);

  // Terracotta cornice & overhanging RCC roof slab
  const shRoof = new THREE.Mesh(track(new THREE.BoxGeometry(shW + 0.44, 0.22, shD + 0.44)), pvcCapMat);
  shRoof.position.y = shH + 0.11;
  shRoof.castShadow = true;
  shRoof.receiveShadow = true;
  stairHouse.add(shRoof);
  const shBand = new THREE.Mesh(track(new THREE.BoxGeometry(shW + 0.08, 0.18, shD + 0.08)), parapetTrimMat);
  shBand.position.y = shH - 0.14;
  stairHouse.add(shBand);

  // Painted steel rooftop access door + concrete threshold step + handle + vent louver
  const doorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.16, 2.26, 0.12)), darkMetalMat);
  doorFrame.position.set(0.55, 1.16, shD * 0.5 + 0.02);
  stairHouse.add(doorFrame);
  const doorLeaf = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.02, 2.14, 0.10)),
    track(new THREE.MeshStandardMaterial({ color: '#1F7A82', roughness: 0.48, metalness: 0.28 }))
  );
  doorLeaf.position.set(0.55, 1.14, shD * 0.5 + 0.05);
  stairHouse.add(doorLeaf);
  const handle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.14, 0.04, 0.06)),
    track(new THREE.MeshStandardMaterial({ color: '#E0C068', roughness: 0.35, metalness: 0.72 }))
  );
  handle.position.set(0.92, 1.08, shD * 0.5 + 0.12);
  stairHouse.add(handle);
  const step = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.14, 0.48)), pvcCapMat);
  step.position.set(0.55, 0.07, shD * 0.5 + 0.24);
  stairHouse.add(step);

  // Frosted stairwell window on side
  const stWin = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 0.92, 0.78)),
    track(new THREE.MeshStandardMaterial({ color: '#8BB2C9', roughness: 0.42, metalness: 0.1 }))
  );
  stWin.position.set(shW * 0.5 + 0.02, 1.85, -0.35);
  stairHouse.add(stWin);

  // Iron maintenance ladder climbing onto stair-house roof
  for (const lx of [-1.45, -1.05]) {
    const rail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, shH + 0.45, 6)), darkMetalMat);
    rail.position.set(lx, (shH + 0.45) * 0.5, shD * 0.5 + 0.20);
    stairHouse.add(rail);
  }
  for (let ry = 0.42; ry <= shH + 0.1; ry += 0.38) {
    const rung = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.40, 6)), darkMetalMat);
    rung.rotation.z = Math.PI * 0.5;
    rung.position.set(-1.25, ry, shD * 0.5 + 0.20);
    stairHouse.add(rung);
  }

  // Classic Bangladeshi Overhead Water Tank (Gazi style) firmly atop the RCC Staircase House!
  const overheadTankGroup = new THREE.Group();
  overheadTankGroup.name = 'BD_OverheadWaterTank';
  overheadTankGroup.position.set(-0.2, shH + 0.22, -0.15);
  const brickMat = track(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.90 }));
  for (const px of [-0.55, 0.55]) {
    const pier = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.52, 1.38)), brickMat);
    pier.position.set(px, 0.26, 0);
    pier.castShadow = true;
    overheadTankGroup.add(pier);
  }
  const tankDeck = new THREE.Mesh(track(new THREE.BoxGeometry(1.56, 0.12, 1.56)), pvcCapMat);
  tankDeck.position.y = 0.58;
  overheadTankGroup.add(tankDeck);
  const gaziTank = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.66, 0.66, 1.34, 18)),
    track(new THREE.MeshStandardMaterial({ color: '#1B385C', roughness: 0.42, metalness: 0.12 }))
  );
  gaziTank.position.y = 1.31;
  gaziTank.castShadow = true;
  overheadTankGroup.add(gaziTank);
  const gaziDome = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.26, 0.66, 0.20, 18)),
    track(new THREE.MeshStandardMaterial({ color: '#152C49', roughness: 0.42, metalness: 0.12 }))
  );
  gaziDome.position.y = 2.08;
  overheadTankGroup.add(gaziDome);
  const gaziCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 14)), netPotBlackMat);
  gaziCap.position.y = 2.21;
  overheadTankGroup.add(gaziCap);
  stairHouse.add(overheadTankGroup);

  zoneA.add(stairHouse);

  // Rooftop Drying Clothesline tucked near the right-back corner for authentic Dhaka life
  const roofLinePosts = new THREE.Group();
  roofLinePosts.position.set(7.6, 0, -7.2);
  for (const px of [-2.2, 2.2]) {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.042, 2.05, 8)), frameSteelMat);
    post.position.set(px, 1.025, 0);
    roofLinePosts.add(post);
  }
  const roofLaundry = createClothesline(4.35, 955, 0.18);
  roofLaundry.position.y = 1.92;
  roofLinePosts.add(roofLaundry);
  zoneA.add(roofLinePosts);

  // ==========================================================================
  // Multi-Tier & A-Frame Hydroponic Racks (Expanded Layout!)
  // ==========================================================================
  const allPipeFlowPaths: THREE.CatmullRomCurve3[] = [];
  const animatedPlants: THREE.Object3D[] = [];

  function buildAFrameRack(
    name: string,
    width: number,
    tiers: number,
    seed: number,
    includeCutawayGap: boolean
  ): THREE.Group {
    const rack = new THREE.Group();
    rack.name = name;
    const baseHalfZ = 0.68;
    const topY = 0.42 + tiers * 0.42;

    const legXs = [-width * 0.46, 0, width * 0.46];
    for (const lx of legXs) {
      for (const side of [-1, 1]) {
        const legStart = new THREE.Vector3(lx, 0, side * baseHalfZ);
        const legEnd = new THREE.Vector3(lx, topY + 0.1, side * 0.10);
        const dir = new THREE.Vector3().subVectors(legEnd, legStart);
        const len = dir.length();
        const tube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.03, len, 8)), frameSteelMat);
        tube.position.copy(legStart).addScaledVector(dir, 0.5);
        tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        tube.castShadow = true;
        rack.add(tube);

        const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.068, 0.025, 8)), netPotBlackMat);
        pad.position.set(lx, 0.0125, side * baseHalfZ);
        rack.add(pad);
      }
      const tieLow = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.035, baseHalfZ * 1.55)), frameSteelMat);
      tieLow.position.set(lx, 0.46, 0);
      rack.add(tieLow);
      const tieMid = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.035, baseHalfZ * 0.92)), frameSteelMat);
      tieMid.position.set(lx, topY * 0.62, 0);
      rack.add(tieMid);
    }

    const pipeR = 0.088;
    const capGeo = track(new THREE.CylinderGeometry(pipeR + 0.008, pipeR + 0.008, 0.05, 14)).rotateZ(Math.PI * 0.5);
    const fullPipeGeo = track(new THREE.CylinderGeometry(pipeR, pipeR, width, 16)).rotateZ(Math.PI * 0.5);
    const rand = mulberry32(seed);

    for (let t = 0; t < tiers; t++) {
      const f = t / Math.max(1, tiers - 1);
      const py = 0.66 + t * 0.39;
      const pz = THREE.MathUtils.lerp(baseHalfZ * 0.88, 0.24, f);

      for (const side of [1, -1]) {
        const zPos = side * pz;
        const isXRayTier = includeCutawayGap && side === 1 && t === 1;
        if (!isXRayTier) {
          const pipe = new THREE.Mesh(fullPipeGeo, pvcWhiteMat);
          pipe.position.set(0, py, zPos);
          pipe.castShadow = true;
          pipe.receiveShadow = true;
          rack.add(pipe);
          for (const endS of [-1, 1]) {
            const cap = new THREE.Mesh(capGeo, pvcCapMat);
            cap.position.set(endS * (width * 0.5 + 0.015), py, zPos);
            rack.add(cap);
          }
          if (side === 1) {
            allPipeFlowPaths.push(
              new THREE.CatmullRomCurve3([
                new THREE.Vector3(-width * 0.48, py, zPos + 0.01),
                new THREE.Vector3(0, py, zPos + 0.01),
                new THREE.Vector3(width * 0.48, py, zPos + 0.01),
              ])
            );
          }
        }

        const slots = Math.floor(width / 0.39);
        for (let i = 0; i < slots; i++) {
          const px = -width * 0.42 + (i / Math.max(1, slots - 1)) * (width * 0.84);
          if (isXRayTier && px > -0.95 && px < 0.08) continue;
          if (includeCutawayGap && side === 1 && t === 1 && px > 0.36 && px < 0.88) continue;

          const plant = createStrawberryPlantCluster(
            seed + t * 100 + i * 13 + (side > 0 ? 0 : 500),
            1 + Math.floor(rand() * 3),
            rand() > 0.42 ? 1 : 0,
            (i + t) % 3 === 0,
            0.96
          );
          plant.position.set(px, py + pipeR - 0.008, zPos);
          if (side === -1) plant.rotation.y = Math.PI + (rand() - 0.5) * 0.25;
          rack.add(plant);
          animatedPlants.push(plant);
        }
      }
    }
    return rack;
  }

  const heroRack = buildAFrameRack('Hero_HydroponicRack', 3.4, 4, 11, true);
  heroRack.position.set(0, 0, 0);
  zoneA.add(heroRack);

  const rackLeft = buildAFrameRack('Rack_LeftSide', 3.2, 4, 29, false);
  rackLeft.position.set(-4.3, 0, -1.3);
  rackLeft.rotation.y = 0.22;
  zoneA.add(rackLeft);

  const rackRight = buildAFrameRack('Rack_RightSide', 3.2, 4, 47, false);
  rackRight.position.set(4.5, 0, -1.3);
  rackRight.rotation.y = -0.22;
  zoneA.add(rackRight);

  const rackRear = buildAFrameRack('Rack_RearVertical', 4.4, 5, 73, false);
  rackRear.position.set(0.2, 0, -3.7);
  zoneA.add(rackRear);

  const rackFarRight = buildAFrameRack('Rack_FarRightExtra', 2.8, 4, 113, false);
  rackFarRight.position.set(6.4, 0, 2.2);
  rackFarRight.rotation.y = -Math.PI * 0.36;
  zoneA.add(rackFarRight);

  // Extra stacked spare PVC pipes & watering can on expanded rooftop
  const sparePipes = new THREE.Group();
  sparePipes.position.set(7.8, 0.09, -4.4);
  for (let p = 0; p < 3; p++) {
    const sp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.082, 0.082, 2.4, 12)).rotateZ(Math.PI * 0.5), pvcWhiteMat);
    sp.position.set(0, p === 2 ? 0.14 : 0, p === 2 ? 0 : (p - 0.5) * 0.18);
    sparePipes.add(sp);
  }
  zoneA.add(sparePipes);

  // ==========================================================================
  // HERO CLOSE-UP STRAWBERRY CLUSTER (Loop Anchor for Shots 1 & 6 — Connected Stems!)
  // ==========================================================================
  const heroPipeY = 0.66 + 1 * 0.39; // 1.05
  const heroPipeZ = THREE.MathUtils.lerp(0.68 * 0.88, 0.24, 1 / 3); // ~0.479
  const heroCrown = new THREE.Vector3(0, 0.025, 0);

  const heroCluster = new THREE.Group();
  heroCluster.name = 'Hero_StrawberryCluster';
  heroCluster.position.set(0.62, heroPipeY + 0.082, heroPipeZ);

  const heroPot = new THREE.Mesh(netPotGeo, netPotClayMat);
  heroPot.position.y = -0.052;
  heroCluster.add(heroPot);
  const heroCoco = new THREE.Mesh(soilMoundGeo, cocopeatMat);
  heroCoco.position.y = 0.018;
  heroCluster.add(heroCoco);

  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.18;
    const lf = new THREE.Mesh(trifoliateGeo, i % 3 === 0 ? leafDarkMat : i % 3 === 1 ? leafMidMat : leafBrightMat);
    lf.position.set(Math.cos(a) * 0.014, 0.028, Math.sin(a) * 0.014);
    lf.rotation.order = 'YXZ';
    lf.rotation.y = a;
    lf.rotation.x = 0.72 + (i % 2) * 0.26;
    lf.scale.setScalar(1.06 + (i % 3) * 0.12);
    heroCluster.add(lf);
  }
  const heroBerryCoords: Array<[number, number, number, number, number, number]> = [
    [-0.10, -0.082, 0.135, 1.38, 0.14, 0],
    [0.01, -0.098, 0.155, 1.56, -0.04, 0],
    [0.12, -0.075, 0.130, 1.32, -0.18, 1],
    [-0.05, -0.132, 0.125, 1.18, 0.08, 2],
    [0.08, -0.128, 0.118, 1.24, -0.12, 0],
    [0.17, -0.048, 0.108, 0.96, -0.26, 2],
  ];
  for (const [bx, by, bz, bs, rz, mi] of heroBerryCoords) {
    heroCluster.add(createConnectedStrawberry(heroCrown, new THREE.Vector3(bx, by, bz), bs, mi, true, rz, 0.10));
  }
  heroCluster.add(createConnectedFlower(heroCrown, new THREE.Vector3(-0.13, 0.08, 0.11), 1.15, 0.80, 0.24));
  heroCluster.add(createConnectedFlower(heroCrown, new THREE.Vector3(0.14, 0.095, 0.10), 1.05, 0.74, -0.22));
  zoneA.add(heroCluster);

  // Flower-to-Berry Morph Hero (Shot 5 Hand Pollination — connected stalk!)
  const morphGroup = new THREE.Group();
  morphGroup.name = 'Morph_HeroFlowerBerry';
  morphGroup.position.set(0.24, heroPipeY + 0.13, heroPipeZ + 0.13);
  const morphFlower = new THREE.Group();
  const mfCenter = new THREE.Mesh(flowerCenterGeo, flowerCenterMat);
  mfCenter.scale.y = 0.55;
  morphFlower.add(mfCenter, new THREE.Mesh(sharedFlowerPetalsGeo, flowerPetalMat));
  morphFlower.rotation.x = 1.08;
  morphGroup.add(morphFlower);
  const morphBerry = new THREE.Group();
  morphBerry.add(
    new THREE.Mesh(berryGeo, berryMats[0]),
    new THREE.Mesh(sharedCalyxGeo, leafDarkMat),
    new THREE.Mesh(sharedSeedsGeo, berrySeedMat)
  );
  morphBerry.position.y = -0.04;
  morphBerry.scale.setScalar(0.01);
  morphGroup.add(morphBerry);
  zoneA.add(morphGroup);

  root.add(zoneA);

  // ==========================================================================
  // ZONE B: Water Recycling, Reservoir Tank, Pump, Tubing & X-Ray Pipe Module
  // ==========================================================================
  const zoneB = new THREE.Group();
  zoneB.name = 'ZoneB_WaterAndXRay';

  const xrayLen = 1.98;
  const xrayPipeGroup = new THREE.Group();
  xrayPipeGroup.name = 'ZoneB_XRayPipe';
  xrayPipeGroup.position.set(-0.62, heroPipeY, heroPipeZ);

  const pipeR = 0.088;
  const xrayBack = new THREE.Mesh(track(buildHalfPipeGeometry(pipeR, xrayLen, false)), pvcWhiteMat);
  xrayBack.castShadow = true;
  xrayBack.receiveShadow = true;
  xrayPipeGroup.add(xrayBack);

  const fullLeft = new THREE.Mesh(track(new THREE.CylinderGeometry(pipeR, pipeR, 0.72, 16)).rotateZ(Math.PI * 0.5), pvcWhiteMat);
  fullLeft.position.set(-1.34, 0, 0);
  xrayPipeGroup.add(fullLeft);

  const fullRight = new THREE.Mesh(track(new THREE.CylinderGeometry(pipeR, pipeR, 1.32, 16)).rotateZ(Math.PI * 0.5), pvcWhiteMat);
  fullRight.position.set(1.66, 0, 0);
  xrayPipeGroup.add(fullRight);

  const collarGeo = track(new THREE.TorusGeometry(pipeR + 0.01, 0.014, 8, 20)).rotateY(Math.PI * 0.5);
  for (const cx of [-xrayLen * 0.5, xrayLen * 0.5]) {
    const col = new THREE.Mesh(collarGeo, pvcCapMat);
    col.position.x = cx;
    xrayPipeGroup.add(col);
  }

  const xrayFrontCap = new THREE.Mesh(track(buildHalfPipeGeometry(pipeR + 0.002, xrayLen - 0.02, true)), xrayFrontCapMat);
  xrayFrontCap.name = 'XRay_PipeFrontCap';
  xrayPipeGroup.add(xrayFrontCap);

  const streamMesh = new THREE.Mesh(track(new THREE.BoxGeometry(xrayLen - 0.06, 0.062, 0.125)), nutrientWaterMat);
  streamMesh.position.y = -0.04;
  xrayPipeGroup.add(streamMesh);

  const xrayPlantXs = [-0.62, 0.0, 0.62];
  const rootGroups: THREE.Group[] = [];
  for (let i = 0; i < xrayPlantXs.length; i++) {
    const px = xrayPlantXs[i];
    const pTop = createStrawberryPlantCluster(800 + i * 23, 2, 1, false, 1.04);
    pTop.position.set(px, pipeR - 0.008, 0);
    xrayPipeGroup.add(pTop);
    animatedPlants.push(pTop);

    const rg = new THREE.Group();
    rg.position.set(px, 0.02, 0);
    for (let r = 0; r < 9; r++) {
      const rx = ((r % 3) - 1) * 0.026 + (r - 4) * 0.006;
      const rz = (Math.floor(r / 3) - 1) * 0.018;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(rx * 0.4, 0, rz * 0.4),
        new THREE.Vector3(rx * 1.15, -0.035, rz * 1.1),
        new THREE.Vector3(rx * 1.9 + 0.045, -0.072 - (r % 2) * 0.014, rz * 0.7),
      ]);
      rg.add(new THREE.Mesh(track(new THREE.TubeGeometry(curve, 8, 0.0046, 5, false)), rootWhiteMat));
    }
    xrayPipeGroup.add(rg);
    rootGroups.push(rg);
  }

  const nutrientCount = 36;
  const nutGeo = track(new THREE.SphereGeometry(0.011, 7, 6));
  const nutMat = track(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  const nutrientParticles = new THREE.InstancedMesh(nutGeo, nutMat, nutrientCount);
  const nutColors = [
    new THREE.Color('#2CF5FF'),
    new THREE.Color('#74FF9D'),
    new THREE.Color('#FFE66D'),
    new THREE.Color('#70B5FF'),
  ];
  const nutSeeds: Array<{ u: number; yOff: number; zOff: number; speed: number; scale: number }> = [];
  const nRand = mulberry32(999);
  for (let i = 0; i < nutrientCount; i++) {
    nutrientParticles.setColorAt(i, nutColors[i % nutColors.length]);
    nutSeeds.push({
      u: i / nutrientCount,
      yOff: -0.056 + nRand() * 0.042,
      zOff: -0.038 + nRand() * 0.082,
      speed: 0.24 + nRand() * 0.16,
      scale: 0.65 + nRand() * 0.85,
    });
  }
  if (nutrientParticles.instanceColor) nutrientParticles.instanceColor.needsUpdate = true;
  xrayPipeGroup.add(nutrientParticles);
  zoneB.add(xrayPipeGroup);

  // Nutrient Reservoir Tank + Submersible Pump
  const tankGroup = new THREE.Group();
  tankGroup.name = 'ZoneB_NutrientTank';
  tankGroup.position.set(-0.62, 0, 0.16);
  const tankW = 1.18, tankH = 0.56, tankD = 0.72;
  const tankShell = new THREE.Mesh(track(new THREE.BoxGeometry(tankW, tankH, tankD)), tankPlasticMat);
  tankShell.position.y = tankH * 0.5;
  tankGroup.add(tankShell);
  for (const ry of [0.14, 0.30, 0.46]) {
    const rib = new THREE.Mesh(
      track(new THREE.BoxGeometry(tankW + 0.03, 0.024, tankD + 0.03)),
      track(new THREE.MeshStandardMaterial({ color: '#9BD5F0', roughness: 0.4 }))
    );
    rib.position.y = ry;
    tankGroup.add(rib);
  }
  const lid = new THREE.Mesh(
    track(new THREE.BoxGeometry(tankW + 0.05, 0.038, tankD + 0.05)),
    track(new THREE.MeshStandardMaterial({ color: '#1F7FB0', roughness: 0.48 }))
  );
  lid.position.y = tankH + 0.015;
  tankGroup.add(lid);
  const lidCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 0.055, 14)), netPotBlackMat);
  lidCap.position.set(0.32, tankH + 0.042, 0.12);
  tankGroup.add(lidCap);
  const tankWater = new THREE.Mesh(track(new THREE.BoxGeometry(tankW - 0.06, tankH * 0.68, tankD - 0.06)), nutrientWaterMat);
  tankWater.position.y = tankH * 0.36;
  tankGroup.add(tankWater);

  const pumpGroup = new THREE.Group();
  pumpGroup.name = 'Submersible_Pump';
  pumpGroup.position.set(-0.26, 0.11, 0.06);
  pumpGroup.add(
    new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.16, 0.16)), track(new THREE.MeshStandardMaterial({ color: '#222830', roughness: 0.42, metalness: 0.25 })))
  );
  const pumpAccent = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.12, 0.18, 0.18)),
    track(new THREE.MeshStandardMaterial({ color: '#F26419', roughness: 0.38, metalness: 0.12 }))
  );
  pumpAccent.position.x = -0.02;
  pumpGroup.add(pumpAccent);
  const pumpNozzle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.032, 0.08, 10)), netPotBlackMat);
  pumpNozzle.position.set(0.04, 0.12, 0);
  pumpGroup.add(pumpNozzle);
  tankGroup.add(pumpGroup);
  zoneB.add(tankGroup);

  const inletCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.84, 0.26, 0.22),
    new THREE.Vector3(-0.84, 0.62, 0.22),
    new THREE.Vector3(-1.68, 0.68, 0.42),
    new THREE.Vector3(-1.74, 1.83, 0.28),
    new THREE.Vector3(-1.58, 1.83, 0.24),
  ]);
  zoneB.add(new THREE.Mesh(track(new THREE.TubeGeometry(inletCurve, 28, 0.026, 8, false)), hoseBlueMat));

  const returnCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.66, 0.66, 0.59),
    new THREE.Vector3(1.68, 0.38, 0.54),
    new THREE.Vector3(0.45, 0.26, 0.46),
    new THREE.Vector3(-0.18, 0.60, 0.34),
    new THREE.Vector3(-0.26, 0.32, 0.28),
  ]);
  zoneB.add(new THREE.Mesh(track(new THREE.TubeGeometry(returnCurve, 28, 0.026, 8, false)), hoseBlueMat));

  const waterFlowGroup = new THREE.Group();
  waterFlowGroup.name = 'VFX_WaterFlow';
  const dropGeo = track(new THREE.ConeGeometry(0.028, 0.085, 7)).rotateX(Math.PI * 0.5);
  const dropMat = track(new THREE.MeshBasicMaterial({ color: '#4CEEFF' }));
  const allFlowCurves = [inletCurve, returnCurve, ...allPipeFlowPaths.slice(0, 4)];
  const dropsPerCurve = 7;
  const waterFlowInst = new THREE.InstancedMesh(dropGeo, dropMat, allFlowCurves.length * dropsPerCurve);
  waterFlowGroup.add(waterFlowInst);
  zoneB.add(waterFlowGroup);
  root.add(zoneB);

  // ==========================================================================
  // ZONE C: Rooftop Props, Agro-Shade Net, Dhaka Streetscape & Surrounding Buildings
  // ==========================================================================
  const zoneC = new THREE.Group();
  zoneC.name = 'ZoneC_DhakaContext';

  // Potted Marigold & Chili Plants lined along the wider parapet walls
  const marigoldMat1 = track(new THREE.MeshStandardMaterial({ color: '#FF9A1A', roughness: 0.72 }));
  const marigoldMat2 = track(new THREE.MeshStandardMaterial({ color: '#FFD23F', roughness: 0.72 }));
  const chiliMat = track(new THREE.MeshStandardMaterial({ color: '#E03131', roughness: 0.36 }));
  const potGeo = track(new THREE.CylinderGeometry(0.20, 0.14, 0.32, 10));
  const potPositions: Array<[number, number, boolean]> = [
    [-3.6, -9.2, true],
    [-2.4, -9.2, false],
    [1.6, -9.2, true],
    [3.0, -9.2, false],
    [4.6, -9.2, true],
    [-10.1, -3.2, true],
    [-10.1, 0.5, false],
    [-10.1, 3.8, true],
    [10.1, -3.6, false],
    [10.1, 0.4, true],
    [10.1, 3.6, false],
  ];
  for (let i = 0; i < potPositions.length; i++) {
    const [px, pz, isMarigold] = potPositions[i];
    const pg = new THREE.Group();
    const tob = new THREE.Mesh(potGeo, netPotClayMat);
    tob.position.y = 0.16;
    pg.add(tob);
    const bush = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.28, 1)), i % 2 === 0 ? leafDarkMat : leafMidMat);
    bush.position.y = 0.46;
    bush.scale.set(1.05, 1.18, 1.05);
    pg.add(bush);
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2;
      if (isMarigold) {
        const fl = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.055, 0)), b % 2 === 0 ? marigoldMat1 : marigoldMat2);
        fl.position.set(Math.cos(a) * 0.19, 0.56 + (b % 2) * 0.08, Math.sin(a) * 0.19);
        pg.add(fl);
      } else {
        const ch = new THREE.Mesh(track(new THREE.ConeGeometry(0.025, 0.11, 5)), chiliMat);
        ch.position.set(Math.cos(a) * 0.19, 0.46 + (b % 2) * 0.09, Math.sin(a) * 0.19);
        ch.rotation.z = Math.PI + (b % 2 - 0.5) * 0.4;
        pg.add(ch);
      }
    }
    pg.position.set(px, 0, pz);
    zoneC.add(pg);
  }

  // Overhead Agro-Shade Net Canopy
  const shadeNetGroup = new THREE.Group();
  shadeNetGroup.name = 'Agro_ShadeCanopy';
  const netH = 3.65, netW = 13.8, netD = 7.8;
  for (const px of [-netW * 0.5, netW * 0.5]) {
    for (const pz of [-netD * 0.5 - 1.35, netD * 0.5 - 1.35]) {
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.05, netH, 8)), frameSteelMat);
      pole.position.set(px, netH * 0.5, pz);
      pole.castShadow = true;
      shadeNetGroup.add(pole);
    }
  }
  for (const pz of [-netD * 0.5 - 1.35, netD * 0.5 - 1.35]) {
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(netW + 0.2, 0.06, 0.06)), frameSteelMat);
    bar.position.set(0, netH, pz);
    shadeNetGroup.add(bar);
  }
  for (const px of [-netW * 0.5, 0, netW * 0.5]) {
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, netD + 0.2)), frameSteelMat);
    bar.position.set(px, netH, -1.35);
    shadeNetGroup.add(bar);
  }
  const shadeSheetMat = track(
    new THREE.MeshStandardMaterial({
      map: shadeNetTex,
      transparent: true,
      opacity: 0.66,
      roughness: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const netSheet = new THREE.Mesh(track(new THREE.PlaneGeometry(netW, netD)), shadeSheetMat);
  netSheet.rotation.x = Math.PI * 0.5;
  netSheet.position.set(0, netH - 0.02, -1.35);
  shadeNetGroup.add(netSheet);
  zoneC.add(shadeNetGroup);

  // ==========================================================================
  // GROUND-LEVEL DHAKA STREETSCAPE (Replaces Empty Blue Void!)
  // ==========================================================================
  const streetGroup = new THREE.Group();
  streetGroup.name = 'Dhaka_StreetLevel';

  const groundPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(180, 180)),
    track(new THREE.MeshStandardMaterial({ color: '#9DA79F', roughness: 0.96 }))
  );
  groundPlane.rotation.x = -Math.PI * 0.5;
  groundPlane.position.y = STREET_Y;
  streetGroup.add(groundPlane);

  const asphaltMat = track(new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.90 }));
  // Main avenue running right in front of the hero apartment building
  const mainRoad = new THREE.Mesh(track(new THREE.BoxGeometry(160, 0.08, 10.5)), asphaltMat);
  mainRoad.position.set(0, STREET_Y + 0.04, 15.2);
  streetGroup.add(mainRoad);

  // Back avenue behind building block
  const backRoad = new THREE.Mesh(track(new THREE.BoxGeometry(160, 0.08, 8.8)), asphaltMat);
  backRoad.position.set(0, STREET_Y + 0.04, -14.8);
  streetGroup.add(backRoad);

  // Flanking cross roads
  for (const cx of [-18.5, 18.5]) {
    const cross = new THREE.Mesh(
      track(new THREE.BoxGeometry(8.2, 0.08, 140)),
      track(new THREE.MeshStandardMaterial({ color: '#4C545C', roughness: 0.90 }))
    );
    cross.position.set(cx, STREET_Y + 0.035, 0);
    streetGroup.add(cross);
  }

  // Raised concrete sidewalks in front & behind
  const sidewalkMat = track(new THREE.MeshStandardMaterial({ color: '#D3CFC6', roughness: 0.92 }));
  const swFront = new THREE.Mesh(track(new THREE.BoxGeometry(160, 0.24, 2.8)), sidewalkMat);
  swFront.position.set(0, STREET_Y + 0.12, 9.2);
  streetGroup.add(swFront);
  const swFar = new THREE.Mesh(track(new THREE.BoxGeometry(160, 0.24, 2.8)), sidewalkMat);
  swFar.position.set(0, STREET_Y + 0.12, 21.8);
  streetGroup.add(swFar);

  // Roadside shade trees along sidewalks
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: '#6F523A', roughness: 0.90 }));
  for (const tx of [-28, -12, -5.5, 6.2, 12.6, 28, 36]) {
    for (const tz of [9.0, 22.0]) {
      const tr = new THREE.Group();
      const tk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.26, 2.8, 6)), trunkMat);
      tk.position.y = 1.4;
      tr.add(tk);
      const cn = new THREE.Mesh(track(new THREE.IcosahedronGeometry(1.45, 0)), tz < 15 ? leafDarkMat : leafMidMat);
      cn.position.y = 3.2;
      cn.scale.set(1.15, 0.85, 1.15);
      tr.add(cn);
      tr.position.set(tx, STREET_Y + 0.2, tz);
      streetGroup.add(tr);
    }
  }

  // Animated Dhaka Street Traffic: Colorful Cycle Rickshaws, Cars/CNGs & Pedestrians!
  const vehicles: Array<{ grp: THREE.Group; laneZ: number; dir: number; speed: number; baseX: number }> = [];
  const hoodColors = ['#E63946', '#2A9D8F', '#F4A261', '#1D74C8', '#D63E8A', '#55A630'];
  const wheelGeo = track(new THREE.TorusGeometry(0.38, 0.045, 6, 12));
  const wheelMat = track(new THREE.MeshStandardMaterial({ color: '#1F242B', roughness: 0.72 }));

  for (let i = 0; i < 6; i++) {
    const rk = new THREE.Group();
    const hoodMat = track(new THREE.MeshStandardMaterial({ color: hoodColors[i % hoodColors.length], roughness: 0.66 }));
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 0.22, 0.82)), darkMetalMat);
    frame.position.y = 0.44;
    rk.add(frame);
    const hood = new THREE.Mesh(track(new THREE.BoxGeometry(0.82, 0.78, 0.86)), hoodMat);
    hood.position.set(-0.22, 0.96, 0);
    rk.add(hood);
    const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.16, 0.76)), track(new THREE.MeshStandardMaterial({ color: '#D97B29', roughness: 0.8 })));
    seat.position.set(-0.20, 0.62, 0);
    rk.add(seat);
    for (const [wx, wz] of [[-0.45, -0.44], [-0.45, 0.44], [0.58, 0]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.38, wz);
      rk.add(w);
    }
    const dir = i % 2 === 0 ? 1 : -1;
    const laneZ = dir > 0 ? 12.6 : 17.8;
    const baseX = -32 + i * 13;
    rk.position.set(baseX, STREET_Y + 0.08, laneZ);
    if (dir < 0) rk.rotation.y = Math.PI;
    streetGroup.add(rk);
    vehicles.push({ grp: rk, laneZ, dir, speed: 3.1 + (i % 3) * 0.65, baseX });
  }

  // Stylized Cars & Green Dhaka CNG Auto-Rickshaws
  const carColors = ['#18A36E', '#F4F7FA', '#E9C46A', '#E76F51', '#18A36E', '#457B9D'];
  for (let i = 0; i < 6; i++) {
    const car = new THREE.Group();
    const isCng = i === 0 || i === 4;
    const cMat = track(new THREE.MeshStandardMaterial({ color: carColors[i], roughness: 0.42, metalness: 0.22 }));
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(isCng ? 2.1 : 3.2, isCng ? 0.65 : 0.62, isCng ? 1.15 : 1.5)), cMat);
    body.position.y = 0.52;
    car.add(body);
    const cabin = new THREE.Mesh(
      track(new THREE.BoxGeometry(isCng ? 1.45 : 1.75, 0.68, isCng ? 1.08 : 1.38)),
      isCng ? track(new THREE.MeshStandardMaterial({ color: '#1F2A24', roughness: 0.72 })) : track(new THREE.MeshStandardMaterial({ color: '#CBE4F2', roughness: 0.24, metalness: 0.15 }))
    );
    cabin.position.set(-0.15, 1.12, 0);
    car.add(cabin);
    for (const [wx, wz] of [[-1.0, -0.76], [-1.0, 0.76], [1.0, -0.76], [1.0, 0.76]]) {
      const tw = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10)).rotateX(Math.PI * 0.5), wheelMat);
      tw.position.set(wx * (isCng ? 0.72 : 1.0), 0.28, wz * (isCng ? 0.78 : 1.0));
      car.add(tw);
    }
    const dir = i % 2 === 0 ? -1 : 1;
    const laneZ = dir > 0 ? 13.4 : 17.0;
    const baseX = -38 + i * 16;
    car.position.set(baseX, STREET_Y + 0.08, laneZ);
    if (dir < 0) car.rotation.y = Math.PI;
    streetGroup.add(car);
    vehicles.push({ grp: car, laneZ, dir, speed: isCng ? 5.2 : 6.4 + (i % 2) * 1.1, baseX });
  }

  // Animated Sidewalk Pedestrians
  const pedestrians: Array<{ grp: THREE.Group; baseX: number; z: number; dir: number; speed: number; phase: number }> = [];
  const pedRand = mulberry32(777);
  for (let i = 0; i < 14; i++) {
    const pd = new THREE.Group();
    const topMat = laundryMats[i % laundryMats.length];
    const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.26, 1.05, 8)), topMat);
    body.position.y = 0.72;
    pd.add(body);
    const head = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.18, 8, 8)),
      track(new THREE.MeshStandardMaterial({ color: '#B8774E', roughness: 0.78 }))
    );
    head.position.y = 1.44;
    pd.add(head);
    const z = i % 2 === 0 ? 9.1 + (pedRand() - 0.5) * 0.8 : 21.8 + (pedRand() - 0.5) * 0.8;
    const dir = i % 2 === 0 ? 1 : -1;
    const baseX = -30 + i * 4.8;
    pd.position.set(baseX, STREET_Y + 0.24, z);
    streetGroup.add(pd);
    pedestrians.push({ grp: pd, baseX, z, dir, speed: 1.2 + pedRand() * 0.6, phase: i * 1.1 });
  }
  zoneC.add(streetGroup);

  // ==========================================================================
  // DETAILED SURROUNDING DHAKA BUILDINGS (Grounded at y=-15, Balconies & Laundry!)
  // ==========================================================================
  const skylineGroup = new THREE.Group();
  skylineGroup.name = 'Dhaka_CitySkyline';
  const bldgPalettes: Array<[string, string, string]> = [
    ['#C96D54', '#587890', '#E8D5C5'],
    ['#F0D78C', '#4E7287', '#FFF1C7'],
    ['#EFECE4', '#5E8096', '#D4CEC3'],
    ['#61A8A9', '#3D6570', '#CBE6E5'],
    ['#DC988A', '#56758C', '#F2D5CF'],
  ];
  const bldgSpecs: Array<[number, number, number, number, number, number, boolean]> = [
    // [x, z, w, h, d, palIdx, addBalconiesAndRoofLaundry]
    [-31, -24, 7.6, 23, 6.8, 0, true],
    [-21, -24, 6.8, 18.5, 6.4, 1, true],
    [-12, -26, 7.4, 24, 6.8, 2, true],
    [-2.2, -25, 7.2, 20.5, 6.4, 3, true],
    [7.2, -25, 6.8, 19.0, 6.2, 4, true],
    [16.2, -26, 7.6, 25, 6.8, 0, true],
    [25.6, -24, 7.0, 20, 6.4, 2, true],
    [34.5, -24, 7.4, 22, 6.6, 3, true],
    // Deeper horizon tier
    [-38, -42, 9.5, 29, 8.0, 2, false],
    [-25, -44, 8.8, 33, 7.8, 3, false],
    [-13, -45, 10.2, 28, 8.2, 4, false],
    [0, -46, 9.6, 36, 8.0, 1, false],
    [12, -44, 9.8, 31, 7.8, 2, false],
    [25, -45, 9.2, 34, 7.8, 0, false],
    [38, -42, 9.0, 27, 7.5, 3, false],
    // Neighboring left & right flanking apartment blocks
    [-29, -4, 7.5, 17.5, 7.5, 4, true],
    [-29, 7, 7.2, 15.5, 7.0, 1, true],
    [29, -4, 7.6, 18.5, 7.4, 0, true],
    [29, 7, 7.0, 16.0, 7.0, 2, true],
    // Buildings across the front main road (kept lower so foreground never blocked!)
    [-18, 30, 8.4, 15.0, 6.8, 3, true],
    [18, 30, 8.6, 16.2, 6.8, 4, true],
    [0, 34, 9.0, 13.5, 6.8, 1, true],
  ];
  for (let i = 0; i < bldgSpecs.length; i++) {
    const [bx, bz, bw, bh, bd, pIdx, hasDetails] = bldgSpecs[i];
    const [base, win, ledge] = bldgPalettes[pIdx];
    const rows = Math.max(5, Math.round(bh / 2.8));
    const cols = Math.max(3, Math.round(bw / 2.0));
    const tex = track(createBuildingFacadeTexture(base, win, ledge, cols, rows, 500 + i * 17));
    const mat = track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 }));
    const bg = new THREE.Group();
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), mat);
    mesh.position.y = bh * 0.5;
    bg.add(mesh);

    // Rooftop parapet, stair-head & round tank on neighbors
    const roofY = bh;
    const stair = new THREE.Mesh(
      track(new THREE.BoxGeometry(bw * 0.30, 2.2, bd * 0.30)),
      track(new THREE.MeshStandardMaterial({ color: ledge, roughness: 0.88 }))
    );
    stair.position.set(-bw * 0.22, roofY + 1.1, 0);
    bg.add(stair);
    const nTank = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.55, 0.55, 1.05, 10)),
      track(new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#1C395E' : '#252B33', roughness: 0.45 }))
    );
    nTank.position.set(-bw * 0.22, roofY + 2.72, 0);
    bg.add(nTank);

    if (hasDetails) {
      // Rooftop clothesline with hanging laundry on neighboring roofs!
      const nLine = createClothesline(bw * 0.58, 1200 + i * 31, 0.20);
      nLine.position.set(bw * 0.14, roofY + 1.45, bd * 0.20);
      bg.add(nLine);
      for (const px of [-bw * 0.15, bw * 0.43]) {
        const pp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 1.55, 6)), darkMetalMat);
        pp.position.set(px, roofY + 0.78, bd * 0.20);
        bg.add(pp);
      }
      // Front protruding balconies with hanging laundry & balcony greenery
      const fLevels = Math.min(4, Math.floor((bh - 3) / 3.4));
      for (let l = 0; l < fLevels; l++) {
        const fy = 4.2 + l * 3.4;
        const bSlab = new THREE.Mesh(track(new THREE.BoxGeometry(bw * 0.72, 0.20, 0.95)), balSlabMat);
        bSlab.position.set(0, fy, bd * 0.5 + 0.45);
        bg.add(bSlab);
        const rail = new THREE.Mesh(track(new THREE.BoxGeometry(bw * 0.72, 0.75, 0.08)), darkMetalMat);
        rail.position.set(0, fy + 0.48, bd * 0.5 + 0.88);
        bg.add(rail);
        if ((l + i) % 2 === 0) {
          const bl = createClothesline(bw * 0.52, 1500 + i * 19 + l, 0.12);
          bl.position.set(0, fy + 1.25, bd * 0.5 + 0.82);
          bg.add(bl);
        }
        const pot = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.28, 0)), leafMidMat);
        pot.position.set(bw * 0.24, fy + 0.36, bd * 0.5 + 0.58);
        bg.add(pot);
      }
    }

    bg.position.set(bx, STREET_Y, bz);
    skylineGroup.add(bg);
  }
  zoneC.add(skylineGroup);
  root.add(zoneC);

  // ==========================================================================
  // Lead Urban Entrepreneur (Bangladeshi Youth) + Interactive Beat Props
  // ==========================================================================
  const entrepreneur = new THREE.Group();
  entrepreneur.name = 'Lead_Entrepreneur';
  entrepreneur.position.set(1.32, 0, 1.02);
  entrepreneur.rotation.y = -0.68;

  const skinMat = track(new THREE.MeshStandardMaterial({ color: '#C68356', roughness: 0.72 }));
  const hairMat = track(new THREE.MeshStandardMaterial({ color: '#1E232B', roughness: 0.86 }));
  const shirtMat = track(new THREE.MeshStandardMaterial({ color: '#1B7F80', roughness: 0.78 }));
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: '#273242', roughness: 0.84 }));
  const sneakerMat = track(new THREE.MeshStandardMaterial({ color: '#F3F6F9', roughness: 0.62 }));

  for (const sx of [-0.11, 0.11]) {
    const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.09, 0.22)), sneakerMat);
    shoe.position.set(sx, 0.045, 0.03);
    shoe.castShadow = true;
    entrepreneur.add(shoe);
    const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.116, 0.025, 0.226)), shirtMat);
    sole.position.set(sx, 0.0125, 0.03);
    entrepreneur.add(sole);
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.064, 0.72, 10)), pantsMat);
    leg.position.set(sx, 0.44, 0);
    leg.castShadow = true;
    entrepreneur.add(leg);
  }
  const hips = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 0.18, 0.21)), pantsMat);
  hips.position.y = 0.84;
  entrepreneur.add(hips);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.92;
  const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.56, 0.24)), shirtMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  torsoPivot.add(torso);
  const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.12, 0.07, 10)), shirtMat);
  collar.position.y = 0.57;
  torsoPivot.add(collar);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.62;
  const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.185, 16, 14)), skinMat);
  head.scale.set(0.95, 1.06, 0.96);
  head.position.y = 0.16;
  head.castShadow = true;
  headPivot.add(head);
  const hair = new THREE.Mesh(track(new THREE.SphereGeometry(0.194, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat);
  hair.position.set(0, 0.18, -0.02);
  headPivot.add(hair);
  for (const ex of [-0.062, 0.062]) {
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.022, 8, 8)), hairMat);
    eye.position.set(ex, 0.165, 0.162);
    headPivot.add(eye);
  }
  const smile = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.036, 0.008, 6, 10, Math.PI)),
    track(new THREE.MeshBasicMaterial({ color: '#7A3D29' }))
  );
  smile.position.set(0, 0.105, 0.164);
  smile.rotation.z = Math.PI;
  headPivot.add(smile);
  torsoPivot.add(headPivot);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.27, 0.49, 0);
  const lSleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.065, 0.22, 10)), shirtMat);
  lSleeve.position.y = -0.11;
  leftArm.add(lSleeve);
  const lFore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.048, 0.26, 10)), skinMat);
  lFore.position.set(0, -0.32, 0.03);
  lFore.rotation.x = -0.25;
  leftArm.add(lFore);
  const lHand = new THREE.Mesh(track(new THREE.SphereGeometry(0.052, 8, 8)), skinMat);
  lHand.position.set(0, -0.45, 0.07);
  leftArm.add(lHand);
  leftArm.rotation.z = 0.16;
  torsoPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.27, 0.49, 0);
  const rSleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.072, 0.065, 0.22, 10)), shirtMat);
  rSleeve.position.y = -0.11;
  rightArm.add(rSleeve);
  const rFore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.048, 0.26, 10)), skinMat);
  rFore.position.set(0, -0.28, 0.12);
  rFore.rotation.x = -0.95;
  rightArm.add(rFore);
  const rHand = new THREE.Mesh(track(new THREE.SphereGeometry(0.052, 8, 8)), skinMat);
  rHand.position.set(0, -0.33, 0.25);
  rightArm.add(rHand);

  const brushProp = new THREE.Group();
  brushProp.name = 'Prop_PollinationBrush';
  const bHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.011, 0.28, 8)), track(new THREE.MeshStandardMaterial({ color: '#B0743A', roughness: 0.72 })));
  bHandle.rotation.x = Math.PI * 0.5;
  brushProp.add(bHandle);
  const bFerrule = new THREE.Mesh(track(new THREE.CylinderGeometry(0.011, 0.011, 0.036, 8)), frameSteelMat);
  bFerrule.rotation.x = Math.PI * 0.5;
  bFerrule.position.z = 0.155;
  brushProp.add(bFerrule);
  const bBristle = new THREE.Mesh(track(new THREE.ConeGeometry(0.013, 0.052, 8)), track(new THREE.MeshStandardMaterial({ color: '#FFF0C2', roughness: 0.85 })));
  bBristle.rotation.x = Math.PI * 0.5;
  bBristle.position.z = 0.195;
  brushProp.add(bBristle);
  brushProp.position.set(0, -0.31, 0.34);
  rightArm.add(brushProp);

  const tdsProp = new THREE.Group();
  tdsProp.name = 'Prop_DigitalTDSMeter';
  tdsProp.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.028, 0.20)), track(new THREE.MeshStandardMaterial({ color: '#F2F6F9', roughness: 0.36 }))));
  const tdsBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.050, 0.030, 0.042)), track(new THREE.MeshStandardMaterial({ color: '#2196F3', roughness: 0.38 })));
  tdsBand.position.z = -0.05;
  tdsProp.add(tdsBand);
  const tdsScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.034, 0.024)), track(new THREE.MeshBasicMaterial({ color: '#39F3FF' })));
  tdsScreen.rotation.x = -Math.PI * 0.5;
  tdsScreen.position.set(0, 0.016, 0.02);
  tdsProp.add(tdsScreen);
  tdsProp.position.set(0, -0.32, 0.31);
  rightArm.add(tdsProp);

  rightArm.rotation.set(-0.55, -0.18, -0.18);
  torsoPivot.add(rightArm);
  entrepreneur.add(torsoPivot);
  root.add(entrepreneur);

  // Slatted Harvest Basket overflowing with glossy red strawberries
  const basketGroup = new THREE.Group();
  basketGroup.name = 'Prop_HarvestBasket';
  basketGroup.position.set(1.98, 0, 0.56);
  const crateMat = track(new THREE.MeshStandardMaterial({ color: '#C68B59', roughness: 0.84 }));
  const crateBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.04, 0.40)), crateMat);
  crateBase.position.y = 0.02;
  basketGroup.add(crateBase);
  for (const sy of [0.10, 0.21]) {
    for (const sz of [-0.18, 0.18]) {
      const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.065, 0.028)), crateMat);
      slat.position.set(0, sy, sz);
      basketGroup.add(slat);
    }
    for (const sx of [-0.26, 0.26]) {
      const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.065, 0.38)), crateMat);
      slat.position.set(sx, sy, 0);
      basketGroup.add(slat);
    }
  }
  const bRand = mulberry32(707);
  for (let i = 0; i < 18; i++) {
    const hb = new THREE.Group();
    hb.add(new THREE.Mesh(berryGeo, berryMats[i % 3]), new THREE.Mesh(sharedCalyxGeo, leafDarkMat));
    hb.scale.setScalar(1.05 + bRand() * 0.25);
    hb.position.set(-0.18 + bRand() * 0.36, 0.14 + bRand() * 0.12, -0.12 + bRand() * 0.24);
    hb.rotation.set(bRand() * 0.9, bRand() * Math.PI * 2, bRand() * 0.9);
    basketGroup.add(hb);
  }
  root.add(basketGroup);

  // ==========================================================================
  // VFX: Translucent Green Organic Shield Dome + Deflecting Stylized Bugs
  // ==========================================================================
  const shieldGroup = new THREE.Group();
  shieldGroup.name = 'VFX_OrganicShield';
  const shieldMat = track(
    new THREE.MeshStandardMaterial({
      color: '#34E88B',
      emissive: '#10B96A',
      emissiveIntensity: 0.48,
      transparent: true,
      opacity: 0.18,
      roughness: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const shieldWireMat = track(new THREE.MeshBasicMaterial({ color: '#7DFFB8', wireframe: true, transparent: true, opacity: 0.28 }));
  const shieldGeo = track(new THREE.SphereGeometry(2.15, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62));
  shieldGeo.scale(1.04, 1.02, 0.62);
  const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
  shieldDome.position.set(0, 0, 0.05);
  shieldGroup.add(shieldDome);
  const shieldWire = new THREE.Mesh(shieldGeo, shieldWireMat);
  shieldWire.position.copy(shieldDome.position);
  shieldWire.scale.setScalar(1.008);
  shieldGroup.add(shieldWire);

  const bugEntries: Array<{ grp: THREE.Group; ang: number; h: number; phase: number }> = [];
  const bugMat = track(new THREE.MeshStandardMaterial({ color: '#2B2126', roughness: 0.45 }));
  const wingMat = track(new THREE.MeshBasicMaterial({ color: '#D8E3EC', transparent: true, opacity: 0.72, side: THREE.DoubleSide }));
  for (let i = 0; i < 10; i++) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 6, 6)), bugMat);
    body.scale.set(0.85, 0.75, 1.35);
    bg.add(body);
    for (const side of [-1, 1]) {
      const wg = new THREE.Mesh(track(new THREE.PlaneGeometry(0.075, 0.032)), wingMat);
      wg.position.set(side * 0.042, 0.025, 0);
      wg.rotation.y = side * 0.35;
      bg.add(wg);
    }
    shieldGroup.add(bg);
    bugEntries.push({
      grp: bg,
      ang: -Math.PI * 0.32 + (i / 9) * Math.PI * 0.64,
      h: 0.75 + (i % 4) * 0.38,
      phase: i * 0.85,
    });
  }
  root.add(shieldGroup);

  // ==========================================================================
  // Apply Config & Shot Blocking
  // ==========================================================================
  const applyShirt = (shirt: HydroShirtId) => shirtMat.color.set(shirt === 'teal' ? '#1B7F80' : '#E88322');
  const applyProp = (prop: HydroPropId) => {
    brushProp.visible = prop === 'brush';
    tdsProp.visible = prop === 'tds-meter';
    basketGroup.scale.setScalar(prop === 'basket' ? 1.12 : 1.0);
  };

  let shotXRayMix = 0;
  let shotMorphMix = 0;

  const applyConfig = (next: HydroponicRooftopConfig) => {
    lastConfig = { ...next };
    applyShirt(next.shirtColor);
    const autoProp: HydroPropId =
      next.shot === 'shot-3' ? 'tds-meter' : next.shot === 'shot-5' ? 'brush' : next.activeProp;
    applyProp(autoProp);

    waterFlowGroup.visible = next.showWaterFlow || next.shot === 'shot-3';
    shieldGroup.visible = next.showOrganicShield || next.shot === 'shot-4';
    shadeNetGroup.visible = next.showShadeNet;
    entrepreneur.visible = next.showEntrepreneur;

    if (next.shot === 'shot-3') {
      entrepreneur.position.set(0.32, 0, 0.92);
      entrepreneur.rotation.y = -2.25;
      rightArm.rotation.set(-0.92, 0.15, -0.05);
    } else if (next.shot === 'shot-5') {
      entrepreneur.position.set(0.95, 0, 0.96);
      entrepreneur.rotation.y = -0.92;
      rightArm.rotation.set(-1.12, -0.25, -0.08);
    } else {
      entrepreneur.position.set(1.32, 0, 1.02);
      entrepreneur.rotation.y = -0.68;
      rightArm.rotation.set(-0.55, -0.18, -0.18);
    }
  };
  applyConfig(initialConfig);

  const getShotCamera = (shot: HydroShotId, t: number) => {
    const u = THREE.MathUtils.clamp(t, 0, 1);
    const ease = u * u * (3 - 2 * u);
    const pos = new THREE.Vector3();
    const target = new THREE.Vector3();
    let fov = 44;

    if (shot === 'shot-1') {
      pos.lerpVectors(new THREE.Vector3(0.72, 1.15, 1.62), new THREE.Vector3(3.6, 3.2, 9.6), ease);
      target.lerpVectors(new THREE.Vector3(0.62, 1.04, 0.50), new THREE.Vector3(-0.3, 1.35, -1.2), ease);
      fov = THREE.MathUtils.lerp(36, 44, ease);
    } else if (shot === 'shot-2') {
      pos.lerpVectors(new THREE.Vector3(-0.35, 1.24, 2.55), new THREE.Vector3(-0.58, 1.09, 1.56), ease);
      target.set(-0.62, 1.04, 0.46);
      fov = 38;
    } else if (shot === 'shot-3') {
      pos.lerpVectors(new THREE.Vector3(-2.85, 1.18, 2.25), new THREE.Vector3(-1.85, 1.48, 3.05), ease);
      target.set(-0.48, 0.72, 0.24);
      fov = 40;
    } else if (shot === 'shot-4') {
      pos.lerpVectors(new THREE.Vector3(0.25, 1.85, 5.85), new THREE.Vector3(-0.85, 1.65, 5.25), ease);
      target.set(0.0, 1.22, 0.12);
      fov = 42;
    } else if (shot === 'shot-5') {
      if (u < 0.58) {
        const k = u / 0.58;
        pos.lerpVectors(new THREE.Vector3(0.55, 1.38, 2.02), new THREE.Vector3(0.42, 1.34, 1.88), k);
        target.set(0.26, 1.20, 0.58);
        fov = 38;
      } else {
        const k = (u - 0.58) / 0.42;
        const ke = k * k * (3 - 2 * k);
        pos.lerpVectors(new THREE.Vector3(0.42, 1.34, 1.88), new THREE.Vector3(1.15, 2.15, 5.25), ke);
        target.lerpVectors(new THREE.Vector3(0.26, 1.20, 0.58), new THREE.Vector3(0.0, 2.10, -0.4), ke);
        fov = THREE.MathUtils.lerp(38, 44, ke);
      }
    } else if (shot === 'shot-6') {
      pos.lerpVectors(new THREE.Vector3(2.85, 2.85, 7.6), new THREE.Vector3(0.72, 1.15, 1.62), ease);
      target.lerpVectors(new THREE.Vector3(0.0, 1.35, -0.8), new THREE.Vector3(0.62, 1.04, 0.50), ease);
      fov = THREE.MathUtils.lerp(44, 36, ease);
    } else {
      // Wide establishing shot showing expanded rooftop, stair-house (সিঁড়ি ঘর), skyline & streets
      pos.set(6.8, 5.2, 13.8);
      target.set(-0.4, 1.1, -1.6);
      fov = 44;
    }
    return { pos, target, fov };
  };

  // ==========================================================================
  // Per-Frame Procedural Animation (strictly elapsed-driven!)
  // ==========================================================================
  const dummy = new THREE.Object3D();
  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);

  const update = (elapsed: number, delta: number) => {
    const dt = Math.min(delta || 0.016, 0.05);
    const spd = Math.max(0.2, lastConfig.flowSpeed);

    // Foliage breeze
    for (let i = 0; i < animatedPlants.length; i++) {
      animatedPlants[i].rotation.z = Math.sin(elapsed * 1.45 + i * 0.7) * 0.022;
    }
    heroCluster.rotation.z = Math.sin(elapsed * 1.2) * 0.015;

    // Gentle breeze sway on hanging rooftop & balcony laundry
    for (let i = 0; i < laundryLines.length; i++) {
      laundryLines[i].rotation.x = Math.sin(elapsed * 1.85 + i * 0.9) * 0.14;
    }

    // X-Ray pipe sliding cover
    const wantXRay = lastConfig.xrayCutaway || lastConfig.shot === 'shot-2' ? 1 : 0;
    shotXRayMix = THREE.MathUtils.lerp(shotXRayMix, wantXRay, Math.min(1, dt * 6));
    xrayFrontCap.position.z = shotXRayMix * 0.28;
    xrayFrontCap.position.y = shotXRayMix * 0.06;
    xrayFrontCapMat.opacity = THREE.MathUtils.lerp(1.0, 0.14, shotXRayMix);
    xrayFrontCapMat.depthWrite = shotXRayMix < 0.25;

    for (let i = 0; i < rootGroups.length; i++) {
      rootGroups[i].rotation.z = Math.sin(elapsed * 2.1 + i * 1.1) * 0.065;
    }

    // 16-nutrient glowing particles
    for (let i = 0; i < nutrientCount; i++) {
      const ns = nutSeeds[i];
      const u = (ns.u + elapsed * ns.speed * spd) % 1;
      dummy.position.set(-xrayLen * 0.48 + u * (xrayLen * 0.96), ns.yOff + Math.sin(elapsed * 3.0 + i) * 0.008, ns.zOff);
      dummy.scale.setScalar(ns.scale * (0.85 + Math.sin(elapsed * 4.0 + i) * 0.18));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      nutrientParticles.setMatrixAt(i, dummy.matrix);
    }
    nutrientParticles.instanceMatrix.needsUpdate = true;

    // Water flow loop VFX
    if (waterFlowGroup.visible) {
      let idx = 0;
      for (let c = 0; c < allFlowCurves.length; c++) {
        const curve = allFlowCurves[c];
        for (let k = 0; k < dropsPerCurve; k++) {
          const u = (k / dropsPerCurve + elapsed * 0.34 * spd) % 1;
          curve.getPointAt(u, tmpPt);
          curve.getTangentAt(u, tmpTan);
          dummy.position.copy(tmpPt);
          dummy.quaternion.setFromUnitVectors(zAxis, tmpTan.normalize());
          dummy.scale.setScalar(0.8 + Math.sin(elapsed * 5.0 + idx) * 0.2);
          dummy.updateMatrix();
          waterFlowInst.setMatrixAt(idx++, dummy.matrix);
        }
      }
      waterFlowInst.instanceMatrix.needsUpdate = true;
    }

    tankWater.scale.y = 0.985 + Math.sin(elapsed * 2.2) * 0.015;

    // Entrepreneur breathing & Shot 5 flower->berry morph
    torsoPivot.rotation.x = Math.sin(elapsed * 1.6) * 0.018;
    headPivot.rotation.y = Math.sin(elapsed * 0.85) * 0.08;
    if (lastConfig.shot === 'shot-5') {
      rightArm.rotation.x = -1.12 + Math.sin(elapsed * 4.2) * 0.09;
      shotMorphMix = THREE.MathUtils.clamp((Math.sin(elapsed * 0.72 - Math.PI * 0.3) + 1) * 0.5, 0, 1);
    } else {
      rightArm.rotation.x = (lastConfig.shot === 'shot-3' ? -0.92 : -0.55) + Math.sin(elapsed * 1.8) * 0.03;
      shotMorphMix = THREE.MathUtils.lerp(shotMorphMix, 0.0, Math.min(1, dt * 4));
    }
    morphFlower.scale.setScalar(Math.max(0.001, 1.0 - shotMorphMix * 0.92));
    morphFlower.rotation.y = elapsed * 0.35;
    morphBerry.scale.setScalar(Math.max(0.001, shotMorphMix));
    morphBerry.position.y = -0.025 - shotMorphMix * 0.032;

    // Organic Shield & deflecting bugs
    if (shieldGroup.visible) {
      shieldMat.opacity = 0.14 + Math.sin(elapsed * 2.8) * 0.05;
      shieldWireMat.opacity = 0.22 + Math.sin(elapsed * 2.8 + 0.4) * 0.08;
      for (let i = 0; i < bugEntries.length; i++) {
        const b = bugEntries[i];
        const cycle = (elapsed * 0.85 + b.phase) % 2.0;
        const approach = cycle < 1.0 ? 1.0 - cycle : cycle - 1.0;
        const r = 2.25 + approach * 0.95;
        const lat = b.ang + Math.sin(elapsed * 1.5 + i) * 0.08;
        b.grp.position.set(Math.sin(lat) * r, b.h + Math.sin(elapsed * 5.0 + i) * 0.06, Math.cos(lat) * (r * 0.62) + 0.08);
        b.grp.lookAt(0, b.h, 0);
        if (cycle > 1.0) b.grp.rotateY(Math.PI);
      }
    }

    // Animated Dhaka Street Traffic (rickshaws, cars, CNGs & pedestrians!)
    for (const v of vehicles) {
      const xRaw = v.baseX + elapsed * v.speed * v.dir;
      v.grp.position.x = (((xRaw + 48) % 96) + 96) % 96 - 48;
      v.grp.position.z = v.laneZ;
    }
    for (const p of pedestrians) {
      const xRaw = p.baseX + elapsed * p.speed * p.dir;
      p.grp.position.x = (((xRaw + 40) % 80) + 80) % 80 - 40;
      p.grp.position.y = STREET_Y + 0.24 + Math.abs(Math.sin(elapsed * 6.0 + p.phase)) * 0.04;
    }

    // Fluffy clouds drifting
    for (const c of cloudEntries) {
      c.grp.position.x = ((c.baseX + elapsed * c.speed + 60) % 120) - 60;
    }

    // Flocks of birds flapping and soaring across the sky
    for (const b of birdEntries) {
      const xRaw = b.baseX + elapsed * b.speed;
      b.grp.position.x = (((xRaw + 50) % 100) + 100) % 100 - 50;
      b.grp.position.y = b.baseY + Math.sin(elapsed * 1.8 + b.phase) * 0.45;
      const flap = Math.sin(elapsed * 8.5 + b.phase) * 0.52;
      b.lWing.rotation.z = flap;
      b.rWing.rotation.z = -flap;
    }
  };

  const setExportPBRMode = (enabled: boolean) => {
    xrayFrontCapMat.depthWrite = enabled ? true : shotXRayMix < 0.25;
  };

  const dispose = () => {
    for (const d of disposables) {
      try {
        d.dispose();
      } catch {
        // ignore double-dispose
      }
    }
  };

  return {
    root,
    applyConfig,
    update,
    setExportPBRMode,
    getShotCamera,
    dispose,
  };
}
