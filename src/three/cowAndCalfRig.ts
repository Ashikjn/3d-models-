import * as THREE from 'three';
import type {
  CattleSex,
  CowAnimationId,
  CowCoatId,
  CowConfig,
  ShadingMode,
} from '../types/studio';

interface BovineLimb {
  upper: THREE.Group;
  lower: THREE.Group;
}

interface BovineActor {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  earLPivot: THREE.Group;
  earRPivot: THREE.Group;
  tailPivot: THREE.Group;
  eyelids: THREE.Mesh[];
  hornMeshes: THREE.Object3D[];
  fl: BovineLimb;
  fr: BovineLimb;
  bl: BovineLimb;
  br: BovineLimb;
  outlineMeshes: THREE.Mesh[];
  matBindings: Array<{
    mesh: THREE.Mesh;
    toon: THREE.MeshToonMaterial;
    clay: THREE.MeshStandardMaterial;
  }>;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  texs: THREE.Texture[];
  basePos: THREE.Vector3;
  baseRotY: number;
  isCalf: boolean;
  sex: CattleSex;
  coat: CowCoatId;
}

export interface CowAndCalfController {
  root: THREE.Group;
  getAdult: () => BovineActor;
  getCalf: () => BovineActor;
  pastureGroup: THREE.Group;
  applyConfig: (config: CowConfig) => void;
  update: (elapsedSec: number, dt: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

const OUTLINE_HEX = '#1E2738';

interface CoatPaletteEntry {
  base: string;
  spot: string;
  neckShade: string;
  legSock: string;
  earInner: string;
  muzzle: string;
  hoof: string;
  tuft: string;
  horn: string;
  faceBlaze?: string;
}

const COAT_PALETTE: Record<CowCoatId, CoatPaletteEntry> = {
  holstein: {
    base: '#F7F5F0',
    spot: '#1F2937',
    neckShade: '#1F2937',
    legSock: '#F7F5F0',
    earInner: '#F3B6A9',
    muzzle: '#F4B8A8',
    hoof: '#242D3D',
    tuft: '#1F2937',
    horn: '#EFE5C8',
  },
  'desi-brown': {
    base: '#C27446',
    spot: '#F1E2CE',
    neckShade: '#9E542B',
    legSock: '#A25730',
    earInner: '#F1B3A4',
    muzzle: '#D99E86',
    hoof: '#2E2520',
    tuft: '#5E341D',
    horn: '#EAE0C4',
  },
  'brahman-white': {
    base: '#F2F3F0',
    spot: '#94A3B8',
    neckShade: '#64748B',
    legSock: '#CBD5E1',
    earInner: '#E4AEB0',
    muzzle: '#475569',
    hoof: '#222831',
    tuft: '#334155',
    horn: '#D9D2C1',
  },
  'golden-jersey': {
    base: '#D9A566',
    spot: '#8C5932',
    neckShade: '#7A4A28',
    legSock: '#EBD3AE',
    earInner: '#F4BEB0',
    muzzle: '#543C32',
    hoof: '#2E2520',
    tuft: '#59361F',
    horn: '#EFE5C8',
  },
  belted: {
    base: '#4A332A',
    spot: '#F5F2EB',
    neckShade: '#35221B',
    legSock: '#3D2922',
    earInner: '#E9AFA3',
    muzzle: '#3B2822',
    hoof: '#1E1B18',
    tuft: '#F5F2EB',
    horn: '#E7DFC9',
  },
  'red-angus': {
    base: '#9D3F2A',
    spot: '#6E2618',
    neckShade: '#752919',
    legSock: '#7C2D1B',
    earInner: '#E6A096',
    muzzle: '#4A2B24',
    hoof: '#221C19',
    tuft: '#4E1D13',
    horn: '#DFD4BA',
  },
  'black-angus': {
    base: '#252932',
    spot: '#11151D',
    neckShade: '#181C24',
    legSock: '#1D2129',
    earInner: '#C99694',
    muzzle: '#1E222B',
    hoof: '#0F1218',
    tuft: '#11151D',
    horn: '#D8CFB8',
  },
  hereford: {
    base: '#9E4229',
    spot: '#F7F5F0',
    neckShade: '#7D301D',
    legSock: '#F7F5F0',
    earInner: '#F2B5A7',
    muzzle: '#F3B7A7',
    hoof: '#2C2520',
    tuft: '#F7F5F0',
    horn: '#EFE5C8',
    faceBlaze: '#F7F5F0',
  },
};

function createTwoToneGradientMap(): THREE.DataTexture {
  const data = new Uint8Array([
    162, 162, 162, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createCoatTexture(
  coat: CowCoatId,
  sex: CattleSex,
  seedOffset: number,
  maxAniso: number
): THREE.CanvasTexture {
  const pal = COAT_PALETTE[coat];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, 512, 512);

  if (coat === 'belted') {
    ctx.fillStyle = pal.spot;
    ctx.fillRect(0, 178, 512, 148);
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const y = 178 + Math.sin(x * 0.03 + seedOffset) * 10;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(512, 210);
    ctx.lineTo(0, 210);
    ctx.closePath();
    ctx.fill();
  } else if (coat === 'holstein') {
    ctx.fillStyle = pal.spot;
    const patches: Array<[number, number, number, number, number]> = [
      [110 + seedOffset * 12, 130, 86, 62, 0.3],
      [350 - seedOffset * 10, 150, 92, 68, -0.25],
      [230, 310, 108, 74, 0.18],
      [70, 355, 68, 54, -0.4],
      [430, 330, 74, 58, 0.2],
      [260, 100, 62, 42, -0.1],
    ];
    for (const [px, py, rx, ry, rot] of patches) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (coat === 'desi-brown') {
    ctx.fillStyle = pal.spot;
    const patches: Array<[number, number, number, number, number]> = [
      [150, 240, 115, 72, 0.1],
      [380, 260, 95, 65, -0.15],
      [260, 410, 180, 56, 0],
    ];
    for (const [px, py, rx, ry, rot] of patches) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (coat === 'brahman-white') {
    // Classic cool slate-grey shoulder/rump shading typical of Brahman Zebu bulls
    ctx.fillStyle = pal.spot;
    ctx.globalAlpha = sex === 'bull' ? 0.52 : 0.32;
    ctx.beginPath();
    ctx.ellipse(120, 160, 130, 95, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(410, 340, 110, 82, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.24;
    ctx.fillRect(0, 0, 512, 68);
    ctx.globalAlpha = 1;
  } else if (coat === 'hereford') {
    // Crisp white ventral/crest stripe & neck trim on rich chestnut-red coat
    ctx.fillStyle = pal.spot;
    ctx.fillRect(0, 412, 512, 100);
    ctx.fillRect(0, 0, 512, 42);
    ctx.beginPath();
    ctx.ellipse(256, 86, 150, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (coat === 'red-angus' || coat === 'black-angus') {
    // Subtle flat-vector muscular flank shading bands
    ctx.fillStyle = pal.spot;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, 0, 512, 85);
    ctx.fillRect(0, 430, 512, 82);
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(180, 250, 120, 58, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    // Golden Jersey darker dorsal & shoulder shading blocks
    ctx.fillStyle = pal.spot;
    ctx.globalAlpha = sex === 'bull' ? 0.56 : 0.42;
    ctx.fillRect(0, 0, 512, 115);
    ctx.fillRect(0, 415, 512, 97);
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.ellipse(256, 210, 160, 65, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Bulls carry subtle darker muscular crest shading across upper shoulders
  if (sex === 'bull' && coat !== 'holstein' && coat !== 'belted') {
    ctx.fillStyle = pal.neckShade;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(380, 110, 145, 76, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.max(1, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 118);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.5)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.2)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function disposeActor(actor: BovineActor): void {
  for (const g of actor.geos) g.dispose();
  for (const m of actor.mats) m.dispose();
  for (const t of actor.texs) t.dispose();
}

export function createFlatCastCowAndCalf(
  initialConfig: CowConfig,
  maxAnisotropy = 4
): CowAndCalfController {
  const root = new THREE.Group();
  root.name = 'flatcast_cattle';

  const sharedGeos: THREE.BufferGeometry[] = [];
  const sharedMats: THREE.Material[] = [];
  const sharedTexs: THREE.Texture[] = [];

  const gradientMap = createTwoToneGradientMap();
  sharedTexs.push(gradientMap);

  const outlineMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(OUTLINE_HEX),
    side: THREE.BackSide,
  });
  sharedMats.push(outlineMat);

  let currentConfig: CowConfig = { ...initialConfig };
  let exportPBR = false;

  const makeSharedMatPair = (
    hex: string,
    roughness = 0.88
  ): { toon: THREE.MeshToonMaterial; clay: THREE.MeshStandardMaterial } => {
    const toon = new THREE.MeshToonMaterial({ color: hex, gradientMap });
    const clay = new THREE.MeshStandardMaterial({ color: hex, roughness, metalness: 0.0 });
    sharedMats.push(toon, clay);
    return { toon, clay };
  };

  // --- Shared Pasture Base ---
  const pastureGroup = new THREE.Group();
  pastureGroup.name = 'cattle_pasture_patch';

  const patchDiscGeo = new THREE.CylinderGeometry(2.05, 2.18, 0.06, 28);
  sharedGeos.push(patchDiscGeo);
  const patchDiscPair = makeSharedMatPair('#87B36D', 0.92);
  const patchDisc = new THREE.Mesh(
    patchDiscGeo,
    currentConfig.shadingMode === 'toon' ? patchDiscPair.toon : patchDiscPair.clay
  );
  patchDisc.receiveShadow = true;
  patchDisc.position.y = -0.03;
  pastureGroup.add(patchDisc);

  const grassCount = 78;
  const grassBladeGeo = new THREE.ConeGeometry(0.045, 0.24, 5);
  grassBladeGeo.translate(0, 0.12, 0);
  sharedGeos.push(grassBladeGeo);
  const grassPair = makeSharedMatPair('#6B9954', 0.88);
  const grassInst = new THREE.InstancedMesh(
    grassBladeGeo,
    currentConfig.shadingMode === 'toon' ? grassPair.toon : grassPair.clay,
    grassCount
  );
  grassInst.name = 'pasture_grass_tufts';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < grassCount; i++) {
    const ang = (i / grassCount) * Math.PI * 2 * 3.17;
    const rad = 0.62 + ((i * 0.43) % 1.32);
    dummy.position.set(Math.cos(ang) * rad, 0.0, Math.sin(ang) * rad);
    dummy.rotation.set(((i % 3) - 1) * 0.15, ang, ((i % 2) - 0.5) * 0.14);
    dummy.scale.setScalar(0.75 + (i % 4) * 0.18);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
  }
  grassInst.computeBoundingSphere();
  pastureGroup.add(grassInst);

  const flowerGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.025, 7);
  sharedGeos.push(flowerGeo);
  const flowerPairs: Array<{ mesh: THREE.Mesh; pair: { toon: THREE.MeshToonMaterial; clay: THREE.MeshStandardMaterial } }> = [];
  for (const [fx, fz, hex] of [
    [-1.28, 0.72, '#F2C94C'],
    [1.22, -0.58, '#FFFFFF'],
    [-0.98, -1.04, '#FFFFFF'],
    [1.32, 0.68, '#F2C94C'],
    [0.14, 1.42, '#F2C94C'],
  ] as Array<[number, number, string]>) {
    const pair = makeSharedMatPair(hex, 0.8);
    const flw = new THREE.Mesh(
      flowerGeo,
      currentConfig.shadingMode === 'toon' ? pair.toon : pair.clay
    );
    flw.position.set(fx, 0.06, fz);
    pastureGroup.add(flw);
    flowerPairs.push({ mesh: flw, pair });
  }
  root.add(pastureGroup);

  const buildBovine = (
    name: string,
    isCalf: boolean,
    sex: CattleSex,
    coatId: CowCoatId,
    basePos: [number, number, number],
    baseRotY: number
  ): BovineActor => {
    const isBull = !isCalf && sex === 'bull';
    const isZebu = coatId === 'brahman-white' || coatId === 'desi-brown';
    const pal = COAT_PALETTE[coatId];

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];
    const texs: THREE.Texture[] = [];
    const matBindings: BovineActor['matBindings'] = [];
    const outlineMeshes: THREE.Mesh[] = [];
    const eyelids: THREE.Mesh[] = [];
    const hornMeshes: THREE.Object3D[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    };

    const coatTex = createCoatTexture(coatId, sex, isCalf ? 3 : 0, maxAnisotropy);
    texs.push(coatTex);

    const bindMesh = (
      geo: THREE.BufferGeometry,
      hex: string,
      roughness = 0.86,
      metalness = 0.0,
      map?: THREE.Texture,
      outlineScale = 0
    ): THREE.Mesh => {
      const toon = trackMat(
        new THREE.MeshToonMaterial({
          color: map ? '#FFFFFF' : hex,
          map: map ?? null,
          gradientMap,
        })
      );
      const clay = trackMat(
        new THREE.MeshStandardMaterial({
          color: map ? '#FFFFFF' : hex,
          map: map ?? null,
          roughness,
          metalness,
          flatShading: false,
        })
      );
      const useClay = exportPBR || currentConfig.shadingMode === 'clay';
      const mesh = new THREE.Mesh(trackGeo(geo), useClay ? clay : toon);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      matBindings.push({ mesh, toon, clay });

      if (outlineScale > 1.0) {
        const out = new THREE.Mesh(geo, outlineMat);
        out.scale.setScalar(outlineScale);
        out.visible = !exportPBR && currentConfig.showOutline;
        mesh.add(out);
        outlineMeshes.push(out);
      }
      return mesh;
    };

    const actorRoot = new THREE.Group();
    actorRoot.name = name;
    actorRoot.position.set(...basePos);
    actorRoot.rotation.y = baseRotY;

    const scaleFactor = isCalf ? 0.56 : isBull ? 1.08 : 1.0;
    actorRoot.scale.setScalar(scaleFactor);

    // Grounded contact shadow disc
    const csTex = createContactShadowTexture();
    texs.push(csTex);
    const csMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: csTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.34,
      })
    );
    const csGeo = trackGeo(new THREE.PlaneGeometry(isBull ? 1.72 : 1.55, isBull ? 2.45 : 2.3));
    csGeo.rotateX(-Math.PI / 2);
    const csMesh = new THREE.Mesh(csGeo, csMat);
    csMesh.position.y = 0.006;
    actorRoot.add(csMesh);

    const bodyPivot = new THREE.Group();
    bodyPivot.position.set(0, 0.96, 0);
    actorRoot.add(bodyPivot);

    // 1. Sculpted Barrel Torso (wider & deeper chest on bulls)
    const torsoPts = isBull
      ? [
          new THREE.Vector2(0.01, -0.78),
          new THREE.Vector2(0.26, -0.74),
          new THREE.Vector2(0.37, -0.5),
          new THREE.Vector2(0.41, -0.15),
          new THREE.Vector2(0.42, 0.22),
          new THREE.Vector2(0.46, 0.5),
          new THREE.Vector2(0.34, 0.74),
          new THREE.Vector2(0.01, 0.8),
        ]
      : [
          new THREE.Vector2(0.01, -0.78),
          new THREE.Vector2(0.24, -0.74),
          new THREE.Vector2(0.36, -0.52),
          new THREE.Vector2(0.39, -0.18),
          new THREE.Vector2(0.37, 0.22),
          new THREE.Vector2(0.39, 0.52),
          new THREE.Vector2(0.29, 0.72),
          new THREE.Vector2(0.01, 0.78),
        ];
    const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
    torsoGeo.rotateX(Math.PI / 2);
    torsoGeo.scale(isBull ? 1.04 : 0.95, isBull ? 1.12 : 1.06, 1.0);
    const torsoMesh = bindMesh(torsoGeo, pal.base, 0.88, 0.0, coatTex, 1.035);
    torsoMesh.name = `${name}_torso`;
    bodyPivot.add(torsoMesh);

    // Shoulder hump (larger on Zebu breeds & bulls)
    const humpRadius = isCalf ? 0.14 : isBull ? (isZebu ? 0.29 : 0.24) : isZebu ? 0.23 : 0.18;
    const humpGeo = new THREE.SphereGeometry(humpRadius, 12, 10);
    humpGeo.scale(isBull ? 0.92 : 0.95, isZebu ? 1.05 : 0.74, 1.18);
    const humpMesh = bindMesh(humpGeo, pal.base, 0.88, 0.0, coatTex, 1.045);
    humpMesh.position.set(0, isBull ? (isZebu ? 0.42 : 0.38) : isZebu ? 0.36 : 0.33, 0.38);
    bodyPivot.add(humpMesh);

    // Udder & 4 teats (adult mother cow only — NEVER on bulls or calves)
    if (!isCalf && !isBull) {
      const udderGroup = new THREE.Group();
      udderGroup.name = `${name}_udder`;
      udderGroup.position.set(0, -0.35, -0.36);
      const udderMesh = bindMesh(new THREE.SphereGeometry(0.18, 12, 10), '#F2B8B5', 0.78, 0.0, undefined, 1.05);
      udderMesh.scale.set(1.05, 0.78, 1.15);
      udderGroup.add(udderMesh);
      for (const [tx, tz] of [
        [-0.06, -0.05],
        [0.06, -0.05],
        [-0.06, 0.06],
        [0.06, 0.06],
      ]) {
        const teat = bindMesh(new THREE.CapsuleGeometry(0.022, 0.05, 4, 6), '#E7A39E', 0.75);
        teat.position.set(tx, -0.14, tz);
        udderGroup.add(teat);
      }
      bodyPivot.add(udderGroup);
    }

    // 2. Neck & Dewlap (thick muscular crest & fleshy dewlap on bulls — ZERO neck bells!)
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, isBull ? 0.19 : 0.16, isBull ? 0.61 : 0.62);
    bodyPivot.add(neckPivot);

    const neckGeo = new THREE.CylinderGeometry(
      isCalf ? 0.17 : isBull ? 0.23 : 0.18,
      isCalf ? 0.24 : isBull ? 0.34 : 0.27,
      isBull ? 0.54 : 0.56,
      14
    );
    neckGeo.rotateX(Math.PI * 0.34);
    const neckMesh = bindMesh(
      neckGeo,
      coatId === 'brahman-white' && isBull ? pal.neckShade : pal.base,
      0.88,
      0.0,
      coatId === 'brahman-white' && isBull ? undefined : coatTex,
      1.045
    );
    neckMesh.position.set(0, 0.08, 0.18);
    neckPivot.add(neckMesh);

    // Prominent fleshy dewlap fold for Zebu cattle & bulls (pure anatomy, NO collar/bell)
    if (isBull || isZebu) {
      const dewlapGeo = new THREE.SphereGeometry(isBull ? 0.16 : 0.11, 10, 8);
      dewlapGeo.scale(0.45, 1.45, 1.55);
      const dewlapMesh = bindMesh(
        dewlapGeo,
        coatId === 'hereford' ? pal.spot : pal.base,
        0.88,
        0.0,
        undefined,
        1.05
      );
      dewlapMesh.position.set(0, -0.12, 0.14);
      dewlapMesh.rotation.x = 0.25;
      neckPivot.add(dewlapMesh);
    }

    // 3. Expressive Bovine Head
    const headPivot = new THREE.Group();
    const headScale = isCalf ? 1.24 : isBull ? 1.07 : 1.0;
    headPivot.position.set(0, isBull ? 0.22 : 0.24, isBull ? 0.37 : 0.38);
    headPivot.scale.setScalar(headScale);
    neckPivot.add(headPivot);

    // Skull (signature white face blaze for Hereford!)
    const skullGeo = new THREE.SphereGeometry(0.22, 16, 12);
    skullGeo.scale(isBull ? 1.02 : 0.92, isBull ? 0.98 : 0.96, 1.12);
    const useFaceBlaze = Boolean(pal.faceBlaze);
    const skullMesh = bindMesh(
      skullGeo,
      useFaceBlaze ? pal.faceBlaze! : pal.base,
      0.88,
      0.0,
      useFaceBlaze ? undefined : coatTex,
      1.045
    );
    headPivot.add(skullMesh);

    // Wide flat-vector muzzle
    const muzzleMesh = bindMesh(
      new THREE.CapsuleGeometry(0.11, 0.14, 6, 12),
      pal.muzzle,
      0.8,
      0.0,
      undefined,
      1.05
    );
    muzzleMesh.rotation.z = Math.PI / 2;
    muzzleMesh.position.set(0, -0.07, 0.26);
    muzzleMesh.scale.set(0.82, 1.0, 0.96);
    headPivot.add(muzzleMesh);

    // Nostrils
    for (const side of [-1, 1]) {
      const nostril = bindMesh(new THREE.SphereGeometry(0.024, 8, 6), '#2E2322', 0.65);
      nostril.scale.set(0.8, 1.2, 0.6);
      nostril.position.set(side * 0.068, -0.045, 0.355);
      headPivot.add(nostril);
    }

    // Articulated lower jaw (for mooing & chewing)
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.11, 0.08);
    headPivot.add(jawPivot);
    const lowerJaw = bindMesh(
      new THREE.BoxGeometry(0.19, 0.07, 0.22),
      pal.muzzle,
      0.82,
      0.0,
      undefined,
      1.06
    );
    lowerJaw.position.set(0, -0.025, 0.12);
    jawPivot.add(lowerJaw);

    // Glossy flat-vector eyes with blinking eyelids
    const lidHex = useFaceBlaze ? pal.faceBlaze! : pal.base;
    for (const side of [-1, 1]) {
      const eyeBg = bindMesh(new THREE.SphereGeometry(0.044, 10, 8), '#FFFFFF', 0.35);
      eyeBg.position.set(side * 0.155, 0.045, 0.145);
      headPivot.add(eyeBg);

      const pupil = bindMesh(new THREE.SphereGeometry(0.028, 8, 8), '#1A2130', 0.2);
      pupil.position.set(side * 0.17, 0.045, 0.172);
      headPivot.add(pupil);

      const lid = bindMesh(new THREE.SphereGeometry(0.048, 10, 8), lidHex, 0.88);
      lid.position.set(side * 0.155, 0.045, 0.145);
      lid.scale.set(1.02, 0.08, 1.02);
      headPivot.add(lid);
      eyelids.push(lid);
    }

    // Crown tuft (thicker curly crest on bulls)
    const crownTuft = bindMesh(
      new THREE.ConeGeometry(isBull ? 0.1 : 0.075, isBull ? 0.13 : 0.11, 6),
      pal.tuft,
      0.9,
      0.0,
      undefined,
      1.06
    );
    crownTuft.position.set(0, 0.21, 0.04);
    crownTuft.rotation.x = 0.22;
    headPivot.add(crownTuft);

    // Floppy hinged ears (slightly longer drooping ears on Brahman/Desi Zebu!)
    const earLen = isZebu ? 0.18 : 0.14;
    const earColor = coatId === 'hereford' ? pal.base : pal.spot;
    const buildEar = (side: -1 | 1): THREE.Group => {
      const ep = new THREE.Group();
      ep.position.set(side * 0.18, 0.11, -0.01);
      ep.rotation.z = side * (isZebu ? -0.78 : -0.45);
      ep.rotation.y = side * -0.25;

      const outerEar = bindMesh(
        new THREE.CapsuleGeometry(0.055, earLen, 5, 8),
        earColor,
        0.86,
        0.0,
        undefined,
        1.06
      );
      outerEar.rotation.z = side * -Math.PI / 2;
      outerEar.position.set(side * (earLen * 0.65), 0, 0);
      outerEar.scale.set(0.55, 1.0, 1.18);
      ep.add(outerEar);

      const innerEar = bindMesh(
        new THREE.CapsuleGeometry(0.036, earLen * 0.72, 4, 8),
        pal.earInner,
        0.85
      );
      innerEar.rotation.z = side * -Math.PI / 2;
      innerEar.position.set(side * (earLen * 0.65), -0.005, 0.025);
      innerEar.scale.set(0.32, 1.0, 0.85);
      ep.add(innerEar);

      headPivot.add(ep);
      return ep;
    };
    const earLPivot = buildEar(1);
    const earRPivot = buildEar(-1);

    // Horns (thicker, wider-swept on bulls; slender curved on cows; cute nubs on calves)
    for (const side of [-1, 1]) {
      const curve = isCalf
        ? new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.1, 0.17, 0.0),
            new THREE.Vector3(side * 0.13, 0.22, 0.02),
          ])
        : isBull
        ? new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.12, 0.16, -0.02),
            new THREE.Vector3(side * 0.27, 0.19, -0.03),
            new THREE.Vector3(side * 0.36, 0.27, 0.07),
            new THREE.Vector3(side * 0.32, 0.36, 0.14),
          ])
        : new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.11, 0.16, -0.02),
            new THREE.Vector3(side * 0.22, 0.21, -0.01),
            new THREE.Vector3(side * 0.24, 0.31, 0.06),
          ]);
      const radius = isCalf ? 0.024 : isBull ? 0.038 : 0.03;
      const hornGeo = new THREE.TubeGeometry(curve, 12, radius, 7, false);
      const horn = bindMesh(hornGeo, pal.horn, 0.62, 0.05, undefined, 1.08);
      horn.visible = currentConfig.hasHorns;
      headPivot.add(horn);
      hornMeshes.push(horn);
    }

    // 4. Four Articulated 2-Segment Legs Grounded Flush at Y = 0
    const buildLeg = (lx: number, lz: number, isBack: boolean): BovineLimb => {
      const upper = new THREE.Group();
      upper.position.set(lx, -0.18, lz);
      bodyPivot.add(upper);

      const upperLen = 0.38;
      const upperRadius = isBull ? (isBack ? 0.122 : 0.106) : isBack ? 0.105 : 0.09;
      const upperMesh = bindMesh(
        new THREE.CapsuleGeometry(upperRadius, upperLen - 0.1, 5, 10),
        pal.base,
        0.88,
        0.0,
        coatTex,
        1.05
      );
      upperMesh.position.y = -upperLen * 0.5 + 0.04;
      upper.add(upperMesh);

      const lower = new THREE.Group();
      lower.position.set(0, -upperLen + 0.02, 0);
      upper.add(lower);

      const lowerLen = 0.34;
      const shinMesh = bindMesh(
        new THREE.CylinderGeometry(isBull ? 0.078 : 0.068, isBull ? 0.064 : 0.056, lowerLen, 10),
        pal.legSock,
        0.88,
        0.0,
        undefined,
        1.055
      );
      shinMesh.position.y = -lowerLen * 0.5 + 0.02;
      lower.add(shinMesh);

      const hoof = bindMesh(
        new THREE.CylinderGeometry(isBull ? 0.074 : 0.066, isBull ? 0.088 : 0.078, 0.1, 8),
        pal.hoof,
        0.58,
        0.1,
        undefined,
        1.07
      );
      hoof.position.set(0, -lowerLen - 0.03, 0.015);
      lower.add(hoof);

      return { upper, lower };
    };

    const stanceX = isBull ? 0.25 : 0.22;
    const fl = buildLeg(stanceX, 0.44, false);
    const fr = buildLeg(-stanceX, 0.44, false);
    const bl = buildLeg(stanceX + 0.01, -0.46, true);
    const br = buildLeg(-(stanceX + 0.01), -0.46, true);

    // 5. Swishing Tail + Tuft
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.18, -0.74);
    bodyPivot.add(tailPivot);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.18, -0.1),
      new THREE.Vector3(0, -0.46, -0.13),
      new THREE.Vector3(0, -0.62, -0.1),
    ]);
    const tailMesh = bindMesh(
      new THREE.TubeGeometry(tailCurve, 10, 0.028, 7, false),
      pal.base,
      0.88,
      0.0,
      undefined,
      1.09
    );
    tailPivot.add(tailMesh);

    const tuftGeo = new THREE.ConeGeometry(0.065, 0.2, 7);
    tuftGeo.rotateX(Math.PI);
    const tuftMesh = bindMesh(tuftGeo, pal.tuft, 0.9, 0.0, undefined, 1.07);
    tuftMesh.position.set(0, -0.69, -0.1);
    tailPivot.add(tuftMesh);

    root.add(actorRoot);

    return {
      root: actorRoot,
      bodyPivot,
      neckPivot,
      headPivot,
      jawPivot,
      earLPivot,
      earRPivot,
      tailPivot,
      eyelids,
      hornMeshes,
      fl,
      fr,
      bl,
      br,
      outlineMeshes,
      matBindings,
      geos,
      mats,
      texs,
      basePos: new THREE.Vector3(...basePos),
      baseRotY,
      isCalf,
      sex,
      coat: coatId,
    };
  };

  let adult = buildBovine(
    `adult_${initialConfig.coat}_${initialConfig.sex}`,
    false,
    initialConfig.sex,
    initialConfig.coat,
    [initialConfig.showCalf ? -0.28 : 0.0, 0, 0],
    0.18
  );
  let calf = buildBovine(
    `calf_${initialConfig.calfCoat}`,
    true,
    'cow',
    initialConfig.calfCoat,
    [0.58, 0, 0.34],
    -0.22
  );

  let builtKey = `${initialConfig.sex}|${initialConfig.coat}|${initialConfig.calfCoat}`;

  const syncMaterials = (): void => {
    const useClay = exportPBR || currentConfig.shadingMode === 'clay';
    const showOut = !exportPBR && currentConfig.showOutline;

    patchDisc.material = useClay ? patchDiscPair.clay : patchDiscPair.toon;
    grassInst.material = useClay ? grassPair.clay : grassPair.toon;
    for (const fp of flowerPairs) {
      fp.mesh.material = useClay ? fp.pair.clay : fp.pair.toon;
    }

    for (const actor of [adult, calf]) {
      for (const b of actor.matBindings) {
        b.mesh.material = useClay ? b.clay : b.toon;
      }
      for (const om of actor.outlineMeshes) {
        om.visible = showOut;
      }
    }
  };

  const applyConfig = (config: CowConfig): void => {
    currentConfig = { ...config };
    const nextKey = `${config.sex}|${config.coat}|${config.calfCoat}`;

    if (nextKey !== builtKey) {
      root.remove(adult.root);
      root.remove(calf.root);
      disposeActor(adult);
      disposeActor(calf);

      adult = buildBovine(
        `adult_${config.coat}_${config.sex}`,
        false,
        config.sex,
        config.coat,
        [config.showCalf ? -0.28 : 0.0, 0, 0],
        0.18
      );
      calf = buildBovine(
        `calf_${config.calfCoat}`,
        true,
        'cow',
        config.calfCoat,
        [0.58, 0, 0.34],
        -0.22
      );
      builtKey = nextKey;
    }

    // Center solo adult bull/cow when calf is hidden
    adult.root.position.x = config.showCalf ? -0.28 : 0.0;
    calf.root.visible = config.showCalf;
    pastureGroup.visible = config.showPasture;

    for (const hm of adult.hornMeshes) hm.visible = config.hasHorns;
    for (const hm of calf.hornMeshes) hm.visible = config.hasHorns;

    syncMaterials();
  };

  const setExportPBRMode = (enabled: boolean): void => {
    exportPBR = enabled;
    syncMaterials();
  };

  const animateActor = (actor: BovineActor, anim: CowAnimationId, t: number): void => {
    const phase = actor.isCalf ? t * 1.18 + 0.9 : t;
    const isZebu = actor.coat === 'brahman-white' || actor.coat === 'desi-brown';
    const baseEarZ = isZebu ? -0.78 : -0.45;

    actor.bodyPivot.position.y = 0.96;
    actor.bodyPivot.rotation.set(0, 0, 0);
    actor.neckPivot.rotation.set(0, 0, 0);
    actor.headPivot.rotation.set(0, 0, 0);
    actor.jawPivot.rotation.x = 0;
    actor.earLPivot.rotation.z = baseEarZ;
    actor.earRPivot.rotation.z = -baseEarZ;
    actor.tailPivot.rotation.set(0, 0, 0);
    actor.fl.upper.rotation.x = 0;
    actor.fl.lower.rotation.x = 0;
    actor.fr.upper.rotation.x = 0;
    actor.fr.lower.rotation.x = 0;
    actor.bl.upper.rotation.x = 0;
    actor.bl.lower.rotation.x = 0;
    actor.br.upper.rotation.x = 0;
    actor.br.lower.rotation.x = 0;

    const blinkCycle = phase % 3.4;
    const blinkScale = blinkCycle > 3.22 ? 1.0 : 0.08;
    for (const lid of actor.eyelids) {
      lid.scale.y = blinkScale;
    }

    const breath = Math.sin(phase * 1.9);
    const earFlick = Math.sin(phase * 2.6) > 0.92 ? Math.sin(phase * 18) * 0.25 : 0;
    actor.earLPivot.rotation.z = baseEarZ + earFlick;
    actor.earRPivot.rotation.z = -baseEarZ - earFlick * 0.8;
    actor.tailPivot.rotation.z = Math.sin(phase * 2.8) * 0.28;
    actor.tailPivot.rotation.x = 0.08 + Math.sin(phase * 1.6) * 0.06;

    if (anim === 'idle') {
      actor.bodyPivot.position.y = 0.96 + breath * 0.012;
      actor.headPivot.rotation.y = Math.sin(phase * 0.85) * 0.2;
      actor.headPivot.rotation.x = Math.sin(phase * 0.65) * 0.06;
    } else if (anim === 'graze') {
      const dip = 0.72 + Math.sin(phase * 0.8) * 0.08;
      actor.neckPivot.rotation.x = dip;
      actor.headPivot.rotation.x = -0.25 + Math.sin(phase * 4.5) * 0.06;
      actor.headPivot.rotation.y = Math.sin(phase * 1.1) * 0.18;
      actor.jawPivot.rotation.x = Math.abs(Math.sin(phase * 7.2)) * 0.16;
      actor.tailPivot.rotation.z = Math.sin(phase * 3.4) * 0.34;
    } else if (anim === 'walk') {
      const stride = phase * 4.5;
      const swing = 0.42;
      actor.fl.upper.rotation.x = Math.sin(stride) * swing;
      actor.fl.lower.rotation.x = Math.max(0, -Math.cos(stride)) * 0.45;
      actor.br.upper.rotation.x = Math.sin(stride + 0.3) * swing;
      actor.br.lower.rotation.x = Math.max(0, Math.cos(stride + 0.3)) * 0.35;

      actor.fr.upper.rotation.x = Math.sin(stride + Math.PI) * swing;
      actor.fr.lower.rotation.x = Math.max(0, -Math.cos(stride + Math.PI)) * 0.45;
      actor.bl.upper.rotation.x = Math.sin(stride + Math.PI + 0.3) * swing;
      actor.bl.lower.rotation.x = Math.max(0, Math.cos(stride + Math.PI + 0.3)) * 0.35;

      actor.bodyPivot.position.y = 0.96 + Math.abs(Math.sin(stride * 2)) * 0.032;
      actor.bodyPivot.rotation.z = Math.sin(stride) * 0.03;
      actor.headPivot.rotation.x = Math.sin(stride * 2) * 0.08;
    } else if (anim === 'run') {
      const stride = phase * 7.5;
      const swing = 0.62;
      actor.fl.upper.rotation.x = Math.sin(stride) * swing;
      actor.fl.lower.rotation.x = Math.max(0, -Math.cos(stride)) * 0.72;
      actor.fr.upper.rotation.x = Math.sin(stride + 0.4) * swing;
      actor.fr.lower.rotation.x = Math.max(0, -Math.cos(stride + 0.4)) * 0.72;

      actor.bl.upper.rotation.x = Math.sin(stride + Math.PI) * swing;
      actor.bl.lower.rotation.x = Math.max(0, Math.cos(stride + Math.PI)) * 0.65;
      actor.br.upper.rotation.x = Math.sin(stride + Math.PI + 0.4) * swing;
      actor.br.lower.rotation.x = Math.max(0, Math.cos(stride + Math.PI + 0.4)) * 0.65;

      actor.bodyPivot.position.y = 0.98 + Math.abs(Math.sin(stride)) * 0.095;
      actor.bodyPivot.rotation.x = Math.cos(stride) * 0.08;
      actor.tailPivot.rotation.x = 0.65;
      actor.earLPivot.rotation.z = -0.18;
      actor.earRPivot.rotation.z = 0.18;
    } else if (anim === 'moo') {
      const mooArc = (Math.sin(phase * 2.2) + 1) * 0.5;
      actor.neckPivot.rotation.x = -0.28 * mooArc;
      actor.headPivot.rotation.x = -0.26 * mooArc;
      actor.jawPivot.rotation.x = 0.34 * mooArc;
      actor.bodyPivot.position.y = 0.96 + mooArc * 0.025;
      actor.tailPivot.rotation.z = Math.sin(phase * 4.0) * 0.25;
    } else if (anim === 'nuzzle') {
      if (!actor.isCalf) {
        actor.neckPivot.rotation.y = -0.46 + Math.sin(phase * 1.5) * 0.1;
        actor.neckPivot.rotation.x = 0.34;
        actor.headPivot.rotation.y = -0.22;
        actor.headPivot.rotation.z = 0.16;
      } else {
        actor.neckPivot.rotation.y = 0.48;
        actor.neckPivot.rotation.x = -0.24 + Math.sin(phase * 2.2) * 0.08;
        actor.headPivot.rotation.y = 0.22;
        actor.tailPivot.rotation.z = Math.sin(phase * 8.5) * 0.55;
      }
    }
  };

  const update = (elapsedSec: number, _dt: number): void => {
    const anim = currentConfig.animation;
    if (anim === 'turnaround') {
      root.rotation.y = elapsedSec * ((Math.PI * 2) / 4.5);
      animateActor(adult, 'idle', elapsedSec);
      animateActor(calf, 'idle', elapsedSec);
    } else {
      root.rotation.y = 0;
      animateActor(adult, anim, elapsedSec);
      animateActor(calf, anim, elapsedSec);
    }
  };

  const dispose = (): void => {
    disposeActor(adult);
    disposeActor(calf);
    for (const g of sharedGeos) g.dispose();
    for (const m of sharedMats) m.dispose();
    for (const t of sharedTexs) t.dispose();
  };

  applyConfig(initialConfig);
  update(0, 1 / 30);

  return {
    root,
    getAdult: () => adult,
    getCalf: () => calf,
    pastureGroup,
    applyConfig,
    update,
    setExportPBRMode,
    dispose,
  };
}
