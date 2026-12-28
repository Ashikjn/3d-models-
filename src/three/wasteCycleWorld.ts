import * as THREE from 'three';
import type { WorldAnchorId, WorldGroupId } from '../types/studio';

export interface WasteCycleWorldController {
  root: THREE.Group;
  groups: Record<WorldGroupId, THREE.Group>;
  anchors: Record<WorldAnchorId, THREE.Object3D>;
  skyDome: THREE.Mesh;
  update: (elapsedSec: number) => void;
  applyShotFrame: (
    shotId: string,
    progress01: number,
    camera?: THREE.PerspectiveCamera,
    controlsTarget?: THREE.Vector3,
    deltaSec?: number
  ) => void;
  setGroupVisibility: (visibility: Partial<Record<WorldGroupId, boolean>>) => void;
  dispose: () => void;
}

function createPhoneChargingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 224;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 128, 224);

  const grad = ctx.createLinearGradient(0, 0, 0, 224);
  grad.addColorStop(0, '#0D9488');
  grad.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(10, 14, 108, 196, 14);
  ctx.fill();

  ctx.strokeStyle = '#A8E6CF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(34, 58, 60, 104, 10);
  ctx.stroke();
  ctx.fillStyle = '#A8E6CF';
  ctx.fillRect(50, 48, 28, 10);

  ctx.fillStyle = '#6BCB77';
  ctx.fillRect(42, 96, 44, 58);

  ctx.fillStyle = '#F2C94C';
  ctx.beginPath();
  ctx.moveTo(68, 68);
  ctx.lineTo(48, 114);
  ctx.lineTo(64, 114);
  ctx.lineTo(56, 152);
  ctx.lineTo(82, 104);
  ctx.lineTo(66, 104);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createToiletSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(6, 6, 116, 116, 18);
  ctx.fill();
  ctx.strokeStyle = '#2E6F73';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#2E6F73';
  ctx.beginPath();
  ctx.roundRect(34, 26, 22, 42, 5);
  ctx.fill();
  ctx.fillRect(34, 64, 58, 10);
  ctx.beginPath();
  ctx.moveTo(42, 74);
  ctx.lineTo(88, 74);
  ctx.quadraticCurveTo(86, 102, 64, 102);
  ctx.lineTo(48, 102);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(46, 98, 28, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildWasteCycleWorld(): WasteCycleWorldController {
  const root = new THREE.Group();
  root.name = 'waste_cycle_world';

  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];
  const texsToDispose: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geosToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    matsToDispose.push(m);
    return m;
  };

  // Flat-vector MeshStandardMaterial factory
  const matCache = new Map<string, THREE.MeshStandardMaterial>();
  const flatMat = (hex: string, roughness = 0.84, metalness = 0.04): THREE.MeshStandardMaterial => {
    const key = `${hex}_${roughness}_${metalness}`;
    let m = matCache.get(key);
    if (!m) {
      m = trackMat(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(hex),
          flatShading: true,
          roughness,
          metalness,
        })
      );
      matCache.set(key, m);
    }
    return m;
  };

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    castShadow = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const addCyl = (
    parent: THREE.Object3D,
    rt: number,
    rb: number,
    h: number,
    seg: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rt, rb, h, seg)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const createAnchor = (
    parent: THREE.Object3D,
    id: WorldAnchorId,
    x: number,
    y: number,
    z: number,
    ry = 0
  ): THREE.Object3D => {
    const marker = new THREE.Object3D();
    marker.name = id;
    marker.position.set(x, y, z);
    marker.rotation.y = ry;
    parent.add(marker);
    return marker;
  };

  // Large Bright Sky Dome + 360° Surrounding Terrain Backdrop
  const skyGeo = trackGeo(new THREE.SphereGeometry(260, 28, 18));
  const skyMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#D4EEF7'),
      side: THREE.BackSide,
    })
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'sky_dome';
  root.add(skyDome);

  // Stylized flat-vector clouds floating across full 360° sky
  const cloudMat = flatMat('#FFFFFF', 0.95, 0.0);
  const cloudClusterCoords: Array<[number, number, number, number]> = [
    [-46, 22, -32, 1.8],
    [-16, 26, -38, 2.2],
    [18, 24, -34, 1.9],
    [48, 25, -28, 2.0],
    [-38, 23, 30, 1.7],
    [14, 27, 36, 2.1],
    [52, 22, 26, 1.8],
  ];
  for (const [cx, cy, cz, cs] of cloudClusterCoords) {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(cs);
    for (const [ox, oy, oz, r] of [
      [-1.1, 0, 0, 0.9],
      [0, 0.35, 0.1, 1.25],
      [1.2, 0.05, -0.05, 0.95],
    ]) {
      const puff = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(r, 1)), cloudMat);
      puff.position.set(ox, oy, oz);
      cg.add(puff);
    }
    root.add(cg);
  }

  // Surrounding 360° horizon meadow, connecting back-road & far-bank greenery so every camera angle looks grounded
  {
    const horizonGroup = new THREE.Group();
    horizonGroup.name = 'world_horizon_ground';

    const matMeadow = flatMat('#9CC47E', 0.94);
    const matMeadowDeep = flatMat('#7EA862', 0.92);
    const matServiceRoad = flatMat('#8C9298', 0.9);
    const matRoadCenter = flatMat('#E5C494', 0.85);
    const matFarBank = flatMat('#87B36D', 0.92);
    const matTreeTrunk = flatMat('#7A5C43', 0.88);
    const matTreeCrown = flatMat('#6B9954', 0.82);

    // Northern meadow apron behind the city/village/home corridor (z = -38 to -9)
    addBox(horizonGroup, 148, 0.6, 30, matMeadow, 4, -0.32, -23.5, 0, 0, 0, false);

    // Connecting east-west service boulevard tying Village -> Old Dhaka -> Biogas -> Home -> Wheat Field
    addBox(horizonGroup, 112, 0.1, 3.2, matServiceRoad, 4, 0.02, -13.2, 0, 0, 0, false);
    for (let dx = -44; dx <= 52; dx += 4.5) {
      addBox(horizonGroup, 2.0, 0.03, 0.16, matRoadCenter, dx, 0.08, -13.2, 0, 0, 0, false);
    }

    // Far southern riverbank across the river (z = +18.5 to +44) so 360° reverse views look great
    addBox(horizonGroup, 148, 1.2, 26, matFarBank, 4, -0.58, 31.5, 0, 0, 0, false);

    // Distant rolling flat-vector hills on all sides
    const hillCoords: Array<[number, number, number, number]> = [
      [-56, -34, 14, 5.5],
      [-24, -36, 16, 6.2],
      [14, -35, 18, 5.8],
      [52, -33, 15, 6.5],
      [68, -6, 14, 5.2],
      [-64, 4, 14, 5.0],
      [-40, 38, 16, 5.8],
      [10, 40, 18, 6.0],
      [50, 37, 15, 5.4],
    ];
    for (const [hx, hz, hr, hh] of hillCoords) {
      const hill = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(hr, hh, 7)),
        matMeadowDeep
      );
      hill.position.set(hx, hh * 0.42 - 0.5, hz);
      hill.receiveShadow = true;
      horizonGroup.add(hill);
    }

    // Perimeter flat-vector trees framing the larger world
    const treeCoords: Array<[number, number, number]> = [
      [-54, -18, 1.2],
      [-42, -20, 1.05],
      [-8, -18, 1.15],
      [4, -19, 1.25],
      [26, -18, 1.1],
      [44, -19, 1.2],
      [60, -10, 1.15],
      [60, 2, 1.05],
      [-56, 22, 1.2],
      [-28, 22, 1.1],
      [-2, 23, 1.25],
      [24, 22, 1.15],
      [48, 23, 1.2],
    ];
    for (const [tx, tz, ts] of treeCoords) {
      const tg = new THREE.Group();
      tg.position.set(tx, 0, tz);
      tg.scale.setScalar(ts);
      addCyl(tg, 0.16, 0.24, 2.2, 7, matTreeTrunk, 0, 1.1, 0);
      const c1 = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(1.15, 1)), matTreeCrown);
      c1.position.set(0, 2.7, 0);
      c1.castShadow = true;
      tg.add(c1);
      const c2 = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.85, 1)), matMeadow);
      c2.position.set(0.55, 2.35, 0.35);
      c2.castShadow = true;
      tg.add(c2);
      horizonGroup.add(tg);
    }

    root.add(horizonGroup);
  }

  // Create the 13 exact named groups
  const groups: Record<WorldGroupId, THREE.Group> = {
    old_dhaka_alley: new THREE.Group(),
    dhaka_brick_drain: new THREE.Group(),
    village_backyard_cutaway: new THREE.Group(),
    polluted_riverbank: new THREE.Group(),
    underground_pumping_station: new THREE.Group(),
    treatment_plant_inlet: new THREE.Group(),
    treatment_plant_tanks: new THREE.Group(),
    treatment_plant_outflow: new THREE.Group(),
    biogas_digester_dome: new THREE.Group(),
    generator_to_bedroom: new THREE.Group(),
    bangladeshi_wheat_field: new THREE.Group(),
    dining_table: new THREE.Group(),
    hallway_to_bathroom: new THREE.Group(),
  };

  (Object.keys(groups) as WorldGroupId[]).forEach((name) => {
    groups[name].name = name;
    root.add(groups[name]);
  });

  const anchors = {} as Record<WorldAnchorId, THREE.Object3D>;

  // Reusable animation handle arrays
  const sludgeWaveMeshes: THREE.Mesh[] = [];
  const drainSlabs: THREE.Mesh[] = [];
  let wasteDropPacket: THREE.Group | null = null;
  let pitLiquidMesh: THREE.Mesh | null = null;
  let pitOverflowStream: THREE.Mesh | null = null;
  const germSpheres: Array<{ mesh: THREE.Mesh; basePos: [number, number, number]; phase: number }> = [];
  const stinkRibbons: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  let pumpImpeller: THREE.Group | null = null;
  let pumpGreenLed: THREE.Mesh | null = null;
  const uvLightBeams: THREE.Mesh[] = [];

  let trappedTrashInstanced: THREE.InstancedMesh | null = null;
  const trashItems: Array<{ x: number; y: number; z: number; rot: number; scale: number; phase: number }> = [];

  let aerationBubblesInstanced: THREE.InstancedMesh | null = null;
  const aeroBubbleData: Array<{ x: number; yMin: number; yMax: number; z: number; speed: number; phase: number; s: number }> = [];

  let bacteriaInstanced: THREE.InstancedMesh | null = null;
  const bacteriaData: Array<{ cx: number; cy: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];

  const jumpingFish: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];

  let methaneBubblesInstanced: THREE.InstancedMesh | null = null;
  const methaneData: Array<{ x: number; yMin: number; yMax: number; z: number; speed: number; phase: number; s: number }> = [];

  let generatorBodyGroup: THREE.Group | null = null;
  let ceilingFanGroup: THREE.Group | null = null;

  let wheatInstanced: THREE.InstancedMesh | null = null;
  const wheatStalks: Array<{ x: number; y: number; z: number; h: number; phase: number }> = [];

  const parathaSteamRings: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  let activeShotId = 'old-dhaka';
  let activeShotProgress = 0;

  // ============================================================================
  // 1. OLD DHAKA ALLEY & BRICK SEWERAGE ROAD (`old_dhaka_alley`, `dhaka_brick_drain`)
  // ============================================================================
  {
    const g = groups.old_dhaka_alley;
    const matTerracotta = flatMat('#D98A6C', 0.88);
    const matAgedRed = flatMat('#B55D4C', 0.9);
    const matCream = flatMat('#E5C494', 0.82);
    const matShutter = flatMat('#8FA3AD', 0.72);
    const matDarkWin = flatMat('#263849', 0.55);
    const matTank = flatMat('#2E6F73', 0.52);
    const matMetal = flatMat('#263849', 0.45, 0.35);
    const matWire = flatMat('#1A2130', 0.65, 0.2);

    // 6 dense 3-to-4 story Old Dhaka brick apartment blocks lining a longer street (x around -19)
    const buildings: Array<{
      x: number;
      z: number;
      w: number;
      d: number;
      floors: number;
      facing: 1 | -1;
      brick: THREE.MeshStandardMaterial;
    }> = [
      { x: -24.4, z: -8.6, w: 4.4, d: 5.0, floors: 4, facing: 1, brick: matTerracotta },
      { x: -24.4, z: -3.2, w: 4.4, d: 5.0, floors: 3, facing: 1, brick: matAgedRed },
      { x: -24.4, z: 2.2, w: 4.4, d: 4.8, floors: 4, facing: 1, brick: matTerracotta },
      { x: -13.6, z: -8.4, w: 4.4, d: 5.0, floors: 3, facing: -1, brick: matAgedRed },
      { x: -13.6, z: -3.0, w: 4.4, d: 5.0, floors: 4, facing: -1, brick: matTerracotta },
      { x: -13.6, z: 2.4, w: 4.4, d: 4.8, floors: 3, facing: -1, brick: matAgedRed },
    ];

    const brickDummy = new THREE.Object3D();
    const brickReliefPositions: Array<[number, number, number]> = [];

    for (const b of buildings) {
      const floorH = 2.2;
      const totalH = b.floors * floorH;
      addBox(g, b.w, totalH, b.d, b.brick, b.x, totalH / 2, b.z);

      // Cream plaster roof parapet & horizontal cornice bands
      addBox(g, b.w + 0.18, 0.24, b.d + 0.18, matCream, b.x, totalH + 0.12, b.z);
      for (let f = 1; f <= b.floors; f++) {
        addBox(g, b.w + 0.12, 0.14, b.d + 0.12, matCream, b.x, f * floorH - 0.05, b.z);
      }

      // Street-facing windows with hinged wooden shutters (#8FA3AD) & overhanging balconies
      const streetFaceX = b.x + b.facing * (b.w / 2 + 0.03);
      const outerFaceX = b.x - b.facing * (b.w / 2 + 0.03);
      for (let f = 0; f < b.floors; f++) {
        const wy = f * floorH + 1.1;
        for (const wzOff of [-1.25, 1.25]) {
          const wz = b.z + wzOff;
          // Street-side window + shutters
          addBox(g, 0.08, 1.05, 0.92, matCream, streetFaceX, wy, wz);
          addBox(g, 0.1, 0.86, 0.72, matDarkWin, streetFaceX + b.facing * 0.02, wy, wz);
          addBox(
            g,
            0.05,
            0.84,
            0.32,
            matShutter,
            streetFaceX + b.facing * 0.18,
            wy,
            wz - 0.44,
            0,
            b.facing * 0.55,
            0
          );
          addBox(
            g,
            0.05,
            0.84,
            0.32,
            matShutter,
            streetFaceX + b.facing * 0.18,
            wy,
            wz + 0.44,
            0,
            -b.facing * 0.55,
            0
          );

          // Outer-side windows so 360° camera rotation around the alley looks detailed
          addBox(g, 0.08, 0.95, 0.84, matCream, outerFaceX, wy, wz);
          addBox(g, 0.1, 0.76, 0.66, matDarkWin, outerFaceX - b.facing * 0.02, wy, wz);
        }

        // North & South end-wall windows on corner buildings for full 360° richness
        if (b.z < -7.5 || b.z > 1.8) {
          const endDir = b.z < -7.5 ? -1 : 1;
          const endZ = b.z + endDir * (b.d / 2 + 0.03);
          addBox(g, 0.95, 0.95, 0.08, matCream, b.x, wy, endZ);
          addBox(g, 0.76, 0.76, 0.1, matDarkWin, b.x, wy, endZ + endDir * 0.02);
        }

        // Overhanging balcony on 2nd & 3rd floors
        if (f === 1 || f === 2) {
          const balY = f * floorH + 0.06;
          const balX = b.x + b.facing * (b.w / 2 + 0.45);
          addBox(g, 0.9, 0.14, 2.6, matCream, balX, balY, b.z);
          addBox(g, 0.08, 0.52, 2.6, matMetal, balX + b.facing * 0.4, balY + 0.32, b.z);
          addBox(g, 0.9, 0.08, 0.08, matMetal, balX, balY + 0.55, b.z - 1.25);
          addBox(g, 0.9, 0.08, 0.08, matMetal, balX, balY + 0.55, b.z + 1.25);
        }
      }

      // Collect exposed brick relief blocks for InstancedMesh
      for (let r = 0; r < 14; r++) {
        brickReliefPositions.push([
          streetFaceX + b.facing * 0.02,
          0.6 + (r % b.floors) * 1.9 + ((r * 0.37) % 0.8),
          b.z - 1.9 + ((r * 0.91) % 3.8),
        ]);
      }

      // Rooftop cylindrical water tank
      addBox(g, 1.15, 0.22, 1.15, matCream, b.x - b.facing * 0.5, totalH + 0.34, b.z - 0.6);
      addCyl(g, 0.48, 0.48, 1.05, 14, matTank, b.x - b.facing * 0.5, totalH + 0.98, b.z - 0.6);
      addCyl(g, 0.52, 0.52, 0.1, 14, matCream, b.x - b.facing * 0.5, totalH + 1.52, b.z - 0.6);
    }

    // Instanced exposed brick accents
    const brickInst = new THREE.InstancedMesh(
      trackGeo(new THREE.BoxGeometry(0.06, 0.14, 0.32)),
      matAgedRed,
      brickReliefPositions.length
    );
    brickReliefPositions.forEach(([x, y, z], idx) => {
      brickDummy.position.set(x, y, z);
      brickDummy.updateMatrix();
      brickInst.setMatrixAt(idx, brickDummy.matrix);
    });
    brickInst.computeBoundingSphere();
    g.add(brickInst);

    // Street lampposts + tangled overhead electric wires
    const bulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#F2C94C',
        emissiveIntensity: 0.9,
        flatShading: true,
      })
    );
    const poleCoords: Array<[number, number]> = [
      [-21.4, -9.8],
      [-16.6, -7.2],
      [-21.4, -3.8],
      [-16.6, -1.2],
      [-21.4, 2.0],
      [-16.6, 3.8],
    ];
    for (const [px, pz] of poleCoords) {
      addCyl(g, 0.07, 0.09, 5.4, 8, matMetal, px, 2.7, pz);
      addBox(g, 0.8, 0.08, 0.08, matMetal, px + (px < -19 ? 0.38 : -0.38), 5.15, pz);
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 8, 8)), bulbMat);
      bulb.position.set(px + (px < -19 ? 0.72 : -0.72), 5.06, pz);
      g.add(bulb);
    }

    // Tangled catenary electric wires overhead
    const wireSpans: Array<[THREE.Vector3, THREE.Vector3, number]> = [
      [new THREE.Vector3(-21.4, 4.9, -9.8), new THREE.Vector3(-16.6, 4.85, -7.2), 0.65],
      [new THREE.Vector3(-21.4, 4.6, -9.8), new THREE.Vector3(-16.6, 4.5, -7.2), 0.95],
      [new THREE.Vector3(-16.6, 4.85, -7.2), new THREE.Vector3(-21.4, 4.8, -3.8), 0.72],
      [new THREE.Vector3(-21.4, 4.8, -3.8), new THREE.Vector3(-16.6, 4.75, -1.2), 0.8],
      [new THREE.Vector3(-16.6, 4.75, -1.2), new THREE.Vector3(-21.4, 4.7, 2.0), 0.75],
      [new THREE.Vector3(-21.4, 4.7, 2.0), new THREE.Vector3(-16.6, 4.65, 3.8), 0.68],
      [new THREE.Vector3(-21.7, 4.2, -2.8), new THREE.Vector3(-16.3, 4.3, -2.2), 0.55],
      [new THREE.Vector3(-21.7, 4.4, 1.2), new THREE.Vector3(-16.3, 4.35, 1.8), 0.62],
    ];
    for (const [pA, pB, sag] of wireSpans) {
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      mid.y -= sag;
      const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
      const wireMesh = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(curve, 14, 0.022, 5, false)),
        matWire
      );
      g.add(wireMesh);
    }

    // Animatable falling waste packet prop (`waste_drop_packet`) from window_2nd_floor to street
    wasteDropPacket = new THREE.Group();
    wasteDropPacket.name = 'waste_drop_packet';
    addBox(wasteDropPacket, 0.34, 0.32, 0.28, flatMat('#263849', 0.65), 0, 0, 0);
    addBox(wasteDropPacket, 0.28, 0.08, 0.22, flatMat('#F2C94C', 0.65), 0, 0.19, 0);
    addBox(wasteDropPacket, 0.14, 0.14, 0.1, flatMat('#E05A47', 0.72), 0.12, 0.12, 0.08, 0.3, 0.4, 0.2);
    wasteDropPacket.position.set(-21.2, 2.33, -3.2);
    g.add(wasteDropPacket);

    // 2nd Floor balcony anchor (`window_2nd_floor`)
    anchors.window_2nd_floor = createAnchor(g, 'window_2nd_floor', -21.7, 2.33, -3.2, Math.PI / 2);
  }

  // --- 1B. Dhaka Brick Drain, Cobblestone Road, Domino Slabs, Rickshaws & Sludge Waves ---
  {
    const g = groups.dhaka_brick_drain;
    const matCobble = flatMat('#8C9298', 0.9);
    const matAsphalt = flatMat('#263849', 0.86);
    const matBrick = flatMat('#B55D4C', 0.9);
    const matSludgeDark = flatMat('#5C4332', 0.62);
    const matSludgeWarm = flatMat('#7A5C43', 0.66);

    // Extended cobblestone sidewalks & asphalt street (x = -27 to -11, z = -12 to +6.4)
    addBox(g, 5.2, 0.16, 18.4, matCobble, -24.4, 0.08, -2.8);
    addBox(g, 5.2, 0.16, 18.4, matCobble, -13.6, 0.08, -2.8);
    // Asphalt road lanes flanking central open drain
    addBox(g, 2.3, 0.08, 18.4, matAsphalt, -20.7, 0.04, -2.8);
    addBox(g, 2.3, 0.08, 18.4, matAsphalt, -17.3, 0.04, -2.8);

    // Brick-lined open trench drain along x = -19
    addBox(g, 0.24, 0.42, 18.6, matBrick, -19.52, -0.14, -2.7);
    addBox(g, 0.24, 0.42, 18.6, matBrick, -18.48, -0.14, -2.7);
    addBox(g, 1.04, 0.12, 18.6, matSludgeDark, -19.0, -0.34, -2.7);

    // Removable domino-style concrete/brick drain cover slabs
    for (let i = 0; i < 9; i++) {
      const sz = -10.8 + i * 2.05;
      const slab = addBox(g, 1.18, 0.1, 0.85, i % 2 === 0 ? matCobble : matBrick, -19.0, 0.07, sz);
      drainSlabs.push(slab);
    }

    // Modular rising sludge wave segments flowing toward river outfall
    for (let i = 0; i < 10; i++) {
      const wz = -10.8 + i * 1.82;
      const wave = addBox(
        g,
        0.78,
        0.18,
        1.65,
        i % 2 === 0 ? matSludgeWarm : matSludgeDark,
        -19.0,
        -0.14,
        wz
      );
      sludgeWaveMeshes.push(wave);
    }

    const buildRickshaw = (rx: number, rz: number, ry: number, canopyHex: string): void => {
      const rickshaw = new THREE.Group();
      rickshaw.position.set(rx, 0, rz);
      rickshaw.rotation.y = ry;
      g.add(rickshaw);

      const matTire = flatMat('#1A2130', 0.82);
      const matFrame = flatMat('#2E6F73', 0.48, 0.3);
      const matCanopy = flatMat(canopyHex, 0.78);
      const matCanopyGold = flatMat('#F2C94C', 0.75);
      const matSeat = flatMat('#B55D4C', 0.85);

      const wheelGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.045, 6, 16));
      for (const [wx, wz] of [
        [-0.48, -0.5],
        [0.48, -0.5],
        [0, 0.72],
      ]) {
        const w = new THREE.Mesh(wheelGeo, matTire);
        w.position.set(wx, 0.36, wz);
        w.rotation.y = Math.PI / 2;
        w.castShadow = true;
        rickshaw.add(w);
        addCyl(rickshaw, 0.06, 0.06, 0.1, 8, matCanopyGold, wx, 0.36, wz, 0, 0, Math.PI / 2);
      }
      addCyl(rickshaw, 0.035, 0.035, 1.02, 8, matFrame, 0, 0.36, -0.5, 0, 0, Math.PI / 2);
      addBox(rickshaw, 0.82, 0.14, 0.78, matFrame, 0, 0.46, -0.45);
      addBox(rickshaw, 0.74, 0.14, 0.56, matSeat, 0, 0.58, -0.45);
      addBox(rickshaw, 0.74, 0.44, 0.12, matSeat, 0, 0.8, -0.76);
      addBox(rickshaw, 0.88, 0.42, 0.68, matCanopy, 0, 1.24, -0.52, -0.18, 0, 0);
      addBox(rickshaw, 0.92, 0.12, 0.72, matCanopyGold, 0, 1.46, -0.48, -0.12, 0, 0);
      addBox(rickshaw, 0.08, 0.08, 1.05, matFrame, 0, 0.48, 0.2);
      addCyl(rickshaw, 0.03, 0.03, 0.58, 8, matFrame, 0, 0.68, 0.66, -0.25, 0, 0);
      addBox(rickshaw, 0.52, 0.05, 0.05, matFrame, 0, 0.96, 0.58);
      addBox(rickshaw, 0.24, 0.08, 0.28, matTire, 0, 0.82, 0.05);
    };

    buildRickshaw(-17.45, -2.1, 0.12, '#E05A47');
    buildRickshaw(-20.65, -7.2, Math.PI + 0.08, '#2E6F73');

    anchors.alley_center_to_rickshaw = createAnchor(g, 'alley_center_to_rickshaw', -18.0, 0.08, 0.2, 0);
    anchors.drain_sidewalk = createAnchor(g, 'drain_sidewalk', -16.8, 0.08, 3.1, -0.35);
  }

  // ============================================================================
  // 2. VILLAGE BACKYARD & OUTHOUSE CUTAWAY (`village_backyard_cutaway`)
  // ============================================================================
  {
    const g = groups.village_backyard_cutaway;
    const matMud = flatMat('#C4A47C', 0.92);
    const matSoil = flatMat('#7A5C43', 0.92);
    const matPitDark = flatMat('#5C4332', 0.85);
    const matBamboo = flatMat('#D9B477', 0.86);
    const matTin = flatMat('#8FA3AD', 0.45, 0.42);
    const matBanana = flatMat('#6B9954', 0.78);
    const matLiquid = flatMat('#5C4332', 0.35, 0.08);
    const matPlaster = flatMat('#EFE6D5', 0.88);

    // Larger mud-packed village courtyard + deep cutaway subterranean soil block
    addBox(g, 19.0, 0.2, 16.5, matMud, -37.5, 0.1, -2.5);
    addBox(g, 18.6, 2.4, 14.0, matSoil, -37.5, -1.2, -3.7);

    // Woven bamboo outhouse over pit
    const ox = -38.2;
    const oz = -2.2;
    addBox(g, 2.3, 0.16, 2.3, matMud, ox, 0.24, oz);
    for (const [px, pz] of [
      [-1.0, -1.0],
      [1.0, -1.0],
      [-1.0, 1.0],
      [1.0, 1.0],
    ]) {
      addCyl(g, 0.06, 0.065, 2.3, 8, matBamboo, ox + px, 1.35, oz + pz);
    }
    addBox(g, 2.05, 2.1, 0.1, matBamboo, ox, 1.35, oz - 1.0);
    addBox(g, 0.1, 2.1, 2.05, matBamboo, ox - 1.0, 1.35, oz);
    addBox(g, 0.1, 2.1, 2.05, matBamboo, ox + 1.0, 1.35, oz);
    addBox(g, 0.95, 1.95, 0.08, flatMat('#A88454', 0.88), ox + 0.15, 1.3, oz + 1.15, 0, -0.5, 0);
    addBox(g, 2.65, 0.1, 2.65, matTin, ox, 2.52, oz, 0.16, 0, 0);

    // Cozy rural mud-plaster cottage in rear corner so 360° camera orbit feels inhabited
    addBox(g, 5.2, 2.4, 4.2, matPlaster, -43.2, 1.35, -7.8);
    addBox(g, 5.7, 0.16, 4.7, matTin, -43.2, 2.7, -7.8, 0.14, 0, 0);
    addBox(g, 0.95, 1.75, 0.1, flatMat('#8C5A3C', 0.85), -42.4, 1.05, -5.66);

    // Cross-section cutaway underground latrine pit on front face
    addBox(g, 2.9, 1.85, 2.0, matPitDark, ox, -0.9, 2.8);
    addBox(g, 3.1, 0.16, 0.24, matSoil, ox, 0.12, 3.75);
    pitLiquidMesh = addBox(g, 2.7, 0.8, 1.8, matLiquid, ox, -1.1, 2.85);

    // Curved overflow liquid stream (`underground_pit_overflow`) spilling out when pit nears top
    const overflowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ox + 0.45, 0.18, 3.55),
      new THREE.Vector3(ox + 1.05, 0.12, 3.92),
      new THREE.Vector3(ox + 1.55, -0.35, 4.18),
      new THREE.Vector3(ox + 1.9, -1.05, 4.35),
    ]);
    pitOverflowStream = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(overflowCurve, 16, 0.16, 8, false)),
      flatMat('#7A5C43', 0.4, 0.08)
    );
    pitOverflowStream.name = 'underground_pit_overflow';
    g.add(pitOverflowStream);

    // Lush Bangladeshi banana trees (#6B9954)
    const bananaTrees: Array<[number, number, number]> = [
      [-43.5, -2.5, 1.2],
      [-32.5, -6.4, 1.1],
      [-44.5, 2.8, 1.0],
      [-31.8, -1.2, 1.05],
      [-35.0, -8.2, 1.15],
      [-41.0, 3.2, 0.95],
    ];
    for (const [bx, bz, bs] of bananaTrees) {
      const tree = new THREE.Group();
      tree.position.set(bx, 0.2, bz);
      tree.scale.setScalar(bs);
      addCyl(tree, 0.14, 0.22, 2.4, 8, flatMat('#7A9B57', 0.85), 0, 1.2, 0);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = addBox(tree, 0.55, 0.06, 1.7, matBanana, 0, 2.45, 0, -0.45, ang, 0);
        leaf.position.x = Math.sin(ang) * 0.72;
        leaf.position.z = Math.cos(ang) * 0.72;
      }
      g.add(tree);
    }

    // Instanced grass tufts across courtyard
    const grassCount = 110;
    const grassInst = new THREE.InstancedMesh(
      trackGeo(new THREE.ConeGeometry(0.11, 0.36, 5)),
      matBanana,
      grassCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < grassCount; i++) {
      dummy.position.set(
        -46.0 + ((i * 1.93) % 16.5),
        0.34,
        -9.8 + ((i * 2.47) % 13.8)
      );
      dummy.rotation.set(0, (i * 0.9) % Math.PI, ((i % 3) - 1) * 0.12);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
    }
    grassInst.computeBoundingSphere();
    g.add(grassInst);

    anchors.outhouse_front = createAnchor(g, 'outhouse_front', -35.6, 0.2, 1.3, 0.2);
  }

  // ============================================================================
  // 3. POLLUTED RIVERBANK & UNDERGROUND PUMPING STATION
  // ============================================================================
  {
    const g = groups.polluted_riverbank;
    const matConcrete = flatMat('#8C9298', 0.88);
    const matMurky = flatMat('#4A6B69', 0.42, 0.1);
    const matAlgae = flatMat('#87B36D', 0.55);
    const matGerm = flatMat('#A8E6CF', 0.45);
    const matStink = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#A8E6CF',
        transparent: true,
        opacity: 0.42,
        flatShading: true,
        roughness: 0.6,
      })
    );

    // Extended embankment & concrete ghat steps leading into polluted river
    addBox(g, 20.0, 1.1, 2.8, matConcrete, -19.0, -0.35, 6.2);
    for (let s = 0; s < 5; s++) {
      addBox(g, 5.2, 0.22, 0.54, matConcrete, -19.0, 0.18 - s * 0.22, 6.5 + s * 0.48);
    }

    // Wide murky green-brown river water stretch (x = -58 to +6, z = 8.4..19.4)
    addBox(g, 64.0, 0.8, 11.2, matMurky, -26.0, -1.1, 13.8, 0, 0, 0, false);
    addBox(g, 18.0, 0.12, 4.6, matAlgae, -18.5, -0.68, 11.6, 0, 0.08, 0, false);

    // Stylized floating germ spheres (#A8E6CF)
    const germGeo = trackGeo(new THREE.IcosahedronGeometry(0.18, 1));
    for (let i = 0; i < 18; i++) {
      const gx = -26.0 + i * 1.15;
      const gz = 10.0 + ((i * 2.1) % 6.2);
      const gm = new THREE.Mesh(germGeo, matGerm);
      gm.position.set(gx, -0.58, gz);
      g.add(gm);
      germSpheres.push({ mesh: gm, basePos: [gx, -0.58, gz], phase: i * 0.7 });
    }

    // Translucent wavy stink ribbons rising over polluted water
    for (let i = 0; i < 8; i++) {
      const rx = -24.5 + i * 1.65;
      const rz = 10.4 + (i % 3) * 1.4;
      const pts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.22, 0.65, 0.1),
        new THREE.Vector3(-0.2, 1.35, -0.1),
        new THREE.Vector3(0.18, 2.05, 0.08),
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const rib = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(curve, 12, 0.06, 5, false)),
        matStink
      );
      rib.position.set(rx, -0.35, rz);
      g.add(rib);
      stinkRibbons.push({ mesh: rib, baseY: -0.35, phase: i * 1.1 });
    }

    // Stylized murky water glass prop near river_ghat (`water_glass_prop`)
    const waterGlass = new THREE.Group();
    waterGlass.name = 'water_glass_prop';
    waterGlass.position.set(-17.85, 0.2, 6.28);
    const glassShellMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E0F7FA',
        transparent: true,
        opacity: 0.38,
        roughness: 0.14,
        depthWrite: false,
      })
    );
    addCyl(waterGlass, 0.14, 0.11, 0.36, 12, glassShellMat, 0, 0.18, 0);
    addCyl(waterGlass, 0.12, 0.1, 0.24, 12, matMurky, 0, 0.14, 0);
    g.add(waterGlass);

    anchors.river_ghat = createAnchor(g, 'river_ghat', -19.0, 0.28, 6.5, 0);
  }

  // --- 3B. Subterranean Underground Pumping Station (`underground_pumping_station`) ---
  {
    const g = groups.underground_pumping_station;
    const matChamber = flatMat('#5A626A', 0.88);
    const matDarkChamber = flatMat('#3D444B', 0.9);
    const matPumpOrange = flatMat('#E07A3F', 0.45, 0.25);
    const matPipeTeal = flatMat('#2E6F73', 0.45, 0.35);
    const matCatwalk = flatMat('#8C9298', 0.65, 0.3);
    const matGreenLed = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6BCB77',
        emissive: '#22C55E',
        emissiveIntensity: 1.4,
        flatShading: true,
      })
    );

    // Cutaway concrete chamber box (x = -6.8 to +4.2)
    addBox(g, 11.0, 0.35, 6.0, matDarkChamber, -1.3, -3.75, 5.8);
    addBox(g, 11.0, 4.1, 0.35, matChamber, -1.3, -1.7, 2.95);
    addBox(g, 0.35, 4.1, 6.0, matChamber, -6.65, -1.7, 5.8);
    addBox(g, 0.35, 4.1, 6.0, matChamber, 4.05, -1.7, 5.8);
    addBox(g, 11.3, 0.28, 6.2, matChamber, -1.3, 0.45, 5.8);

    // Massive sloped sewer intake tunnel entering from left
    addCyl(g, 0.68, 0.68, 6.4, 14, matDarkChamber, -9.2, -1.75, 5.6, 0, 0, 1.24);
    addBox(g, 4.6, 0.5, 4.8, flatMat('#5C4332', 0.4), -4.1, -3.35, 5.8);

    // Heavy Industrial Impeller Lift Pump (#E07A3F)
    addBox(g, 1.75, 0.65, 1.5, matDarkChamber, -0.3, -3.25, 5.4);
    addCyl(g, 0.76, 0.76, 0.9, 16, matPumpOrange, -0.3, -2.4, 5.4, Math.PI / 2, 0, 0);
    pumpImpeller = new THREE.Group();
    pumpImpeller.position.set(-0.3, -2.4, 5.95);
    addCyl(pumpImpeller, 0.16, 0.16, 0.2, 10, matCatwalk, 0, 0, 0, Math.PI / 2, 0, 0);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      addBox(
        pumpImpeller,
        0.12,
        0.56,
        0.16,
        matCatwalk,
        Math.cos(ang) * 0.25,
        Math.sin(ang) * 0.25,
        0,
        0,
        0,
        ang + Math.PI / 2
      );
    }
    g.add(pumpImpeller);

    // Vertical & horizontal riser pipe routing wastewater up into Treatment Plant Inlet
    addCyl(g, 0.34, 0.34, 4.3, 12, matPipeTeal, -0.3, -0.45, 5.0);
    addCyl(g, 0.34, 0.34, 6.8, 12, matPipeTeal, 3.0, 1.65, 5.0, 0, 0, Math.PI / 2);

    // Catwalk platform + safety railing + Engineer Control Panel with glowing green button
    addBox(g, 4.6, 0.14, 2.5, matCatwalk, 1.2, -1.72, 5.1);
    addBox(g, 4.6, 0.08, 0.08, matPumpOrange, 1.2, -0.82, 6.26);
    for (const rx of [-0.8, 1.2, 3.2]) {
      addCyl(g, 0.04, 0.04, 0.9, 6, matPumpOrange, rx, -1.25, 6.26);
    }
    addBox(g, 0.85, 1.25, 0.45, matDarkChamber, 2.4, -1.05, 4.35);
    addBox(g, 0.65, 0.42, 0.08, flatMat('#263849', 0.3), 2.4, -0.78, 4.6);
    pumpGreenLed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12)), matGreenLed);
    pumpGreenLed.rotation.x = Math.PI / 2;
    pumpGreenLed.position.set(2.28, -1.06, 4.6);
    g.add(pumpGreenLed);

    anchors.pump_control_platform = createAnchor(g, 'pump_control_platform', 1.35, -1.65, 5.25, 0.25);
  }

  // ============================================================================
  // 4. MODERN WASTEWATER TREATMENT PLANT (`inlet`, `tanks`, `outflow`)
  // ============================================================================
  {
    const g = groups.treatment_plant_inlet;
    const matConc = flatMat('#B0B8C0', 0.85);
    const matSteel = flatMat('#3D444B', 0.45, 0.45);
    const matWaterDirty = flatMat('#5C4332', 0.38);

    // Concrete inlet channel raised platform (x = 5.6 to 12.6)
    addBox(g, 7.0, 1.2, 3.4, matConc, 9.1, 0.6, 5.4);
    addBox(g, 6.6, 0.45, 2.1, matWaterDirty, 9.1, 1.05, 5.4);
    addBox(g, 7.0, 0.14, 1.35, matConc, 9.1, 1.22, 3.35);
    addBox(g, 7.0, 0.07, 0.07, flatMat('#E07A3F', 0.5), 9.1, 2.02, 2.75);

    // Angled Steel Bar Screens (`InstancedMesh`)
    const barCount = 14;
    const barInst = new THREE.InstancedMesh(
      trackGeo(new THREE.BoxGeometry(0.06, 1.15, 0.06)),
      matSteel,
      barCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < barCount; i++) {
      dummy.position.set(10.0, 1.32, 4.48 + i * 0.14);
      dummy.rotation.set(0, 0, -0.42);
      dummy.updateMatrix();
      barInst.setMatrixAt(i, dummy.matrix);
    }
    barInst.computeBoundingSphere();
    g.add(barInst);

    // Instanced colorful polythene bags & chips packets (#F2C94C etc.)
    const trashCount = 24;
    const trashMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        flatShading: true,
        roughness: 0.65,
      })
    );
    trappedTrashInstanced = new THREE.InstancedMesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.14)),
      trashMat,
      trashCount
    );
    const trashPalette = ['#F2C94C', '#EF4444', '#3B82F6', '#EC4899', '#F2C94C', '#FFFFFF'];
    for (let i = 0; i < trashCount; i++) {
      const tx = 9.5 + (i % 3) * 0.14;
      const ty = 1.18 + ((i * 0.13) % 0.25);
      const tz = 4.5 + ((i * 0.43) % 1.7);
      trashItems.push({ x: tx, y: ty, z: tz, rot: i * 0.7, scale: 0.8 + (i % 3) * 0.2, phase: i * 0.6 });
      trappedTrashInstanced.setColorAt(i, new THREE.Color(trashPalette[i % trashPalette.length]));
    }
    trappedTrashInstanced.instanceColor!.needsUpdate = true;
    trappedTrashInstanced.frustumCulled = false;
    g.add(trappedTrashInstanced);

    anchors.inlet_catwalk = createAnchor(g, 'inlet_catwalk', 8.5, 1.29, 3.35, 0.15);
  }

  // --- 4B. Glass Cutaway Tanks (`treatment_plant_tanks`) ---
  {
    const g = groups.treatment_plant_tanks;
    const matConc = flatMat('#B0B8C0', 0.85);
    const matSludge = flatMat('#5C4332', 0.65);
    const matGrease = flatMat('#F2C94C', 0.35, 0.1);
    const matMidWater = flatMat('#6E8E82', 0.35);
    const matAeroWater = flatMat('#58B5B8', 0.3);
    const matGlass = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E0F7FA',
        transparent: true,
        opacity: 0.26,
        roughness: 0.12,
        depthWrite: false,
      })
    );

    // 1. Primary Settling Tank (x = 13.4..18.6)
    addBox(g, 5.2, 0.3, 3.4, matConc, 16.0, 0.15, 5.4);
    addBox(g, 5.2, 2.2, 0.24, matConc, 16.0, 1.25, 3.82);
    addBox(g, 0.24, 2.2, 3.4, matConc, 13.52, 1.25, 5.4);
    addBox(g, 0.24, 2.2, 3.4, matConc, 18.48, 1.25, 5.4);
    addBox(g, 4.7, 0.58, 2.9, matSludge, 16.0, 0.6, 5.4);
    addBox(g, 4.7, 0.95, 2.9, matMidWater, 16.0, 1.35, 5.4);
    addBox(g, 4.7, 0.15, 2.9, matGrease, 16.0, 1.9, 5.4);
    addBox(g, 5.2, 2.2, 0.08, matGlass, 16.0, 1.25, 7.06, 0, 0, 0, false);

    // Connecting pipe
    addCyl(g, 0.24, 0.24, 1.8, 10, flatMat('#2E6F73', 0.45), 19.3, 1.55, 5.4, 0, 0, Math.PI / 2);

    // 2. Aeration Tank (x = 20.0..25.2)
    addBox(g, 5.2, 0.3, 3.4, matConc, 22.6, 0.15, 5.4);
    addBox(g, 5.2, 2.2, 0.24, matConc, 22.6, 1.25, 3.82);
    addBox(g, 0.24, 2.2, 3.4, matConc, 20.12, 1.25, 5.4);
    addBox(g, 0.24, 2.2, 3.4, matConc, 25.08, 1.25, 5.4);
    addBox(g, 4.7, 1.58, 2.9, matAeroWater, 22.6, 1.1, 5.4, 0, 0, 0, false);
    addBox(g, 5.2, 2.2, 0.08, matGlass, 22.6, 1.25, 7.06, 0, 0, 0, false);

    // Instanced rising oxygen bubbles
    const bubbleCount = 64;
    aerationBubblesInstanced = new THREE.InstancedMesh(
      trackGeo(new THREE.SphereGeometry(0.06, 8, 6)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#E0F7FA' })),
      bubbleCount
    );
    for (let i = 0; i < bubbleCount; i++) {
      aeroBubbleData.push({
        x: 20.6 + ((i * 0.71) % 4.0),
        yMin: 0.42,
        yMax: 1.95,
        z: 4.2 + ((i * 0.89) % 2.4),
        speed: 0.45 + (i % 4) * 0.14,
        phase: i * 0.37,
        s: 0.7 + (i % 3) * 0.35,
      });
    }
    aerationBubblesInstanced.frustumCulled = false;
    g.add(aerationBubblesInstanced);

    // Cute glowing instanced bacteria (#6BCB77)
    const bacCount = 30;
    const bacMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6BCB77',
        emissive: '#6BCB77',
        emissiveIntensity: 0.55,
        flatShading: true,
      })
    );
    bacteriaInstanced = new THREE.InstancedMesh(
      trackGeo(new THREE.CapsuleGeometry(0.085, 0.14, 4, 8)),
      bacMat,
      bacCount
    );
    for (let i = 0; i < bacCount; i++) {
      bacteriaData.push({
        cx: 20.8 + ((i * 0.63) % 3.6),
        cy: 0.65 + ((i * 0.29) % 0.95),
        cz: 4.4 + ((i * 0.73) % 2.0),
        rx: 0.24 + (i % 3) * 0.08,
        rz: 0.2 + (i % 2) * 0.1,
        speed: 1.1 + (i % 4) * 0.3,
        phase: i * 0.8,
      });
    }
    bacteriaInstanced.frustumCulled = false;
    g.add(bacteriaInstanced);
  }

  // --- 4C. UV Disinfection & Clean Turquoise Outflow (`treatment_plant_outflow`) ---
  {
    const g = groups.treatment_plant_outflow;
    const matConc = flatMat('#B0B8C0', 0.85);
    const matCleanWater = flatMat('#72DDF7', 0.22, 0.08);
    const matUvLamp = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#9B5DE5',
        emissive: '#9B5DE5',
        emissiveIntensity: 1.35,
        flatShading: true,
      })
    );

    // UV Sterilization channel (x = 25.8..30.2) + animated UV light beams
    addBox(g, 4.4, 1.2, 2.8, matConc, 28.0, 0.6, 5.4);
    addBox(g, 4.0, 0.4, 2.0, matCleanWater, 28.0, 1.05, 5.4);
    addBox(g, 3.8, 0.14, 2.4, flatMat('#263849', 0.5), 28.0, 1.85, 5.4);
    const matUvBeam = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#C084FC',
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    for (let i = 0; i < 6; i++) {
      const lx = 26.7 + i * 0.52;
      const tube = addCyl(g, 0.055, 0.055, 1.8, 8, matUvLamp, lx, 1.62, 5.4, Math.PI / 2, 0, 0);
      tube.name = `uvTube_${i}`;
      const beam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.22, 0.56, 8, 1, true)), matUvBeam);
      beam.position.set(lx, 1.32, 5.4);
      beam.name = `uv_light_beam_${i}`;
      g.add(beam);
      uvLightBeams.push(beam);
    }

    // Sparkling turquoise cascade spillway pouring back into wide clean eastern river
    addBox(g, 2.8, 0.18, 2.4, matCleanWater, 30.8, 0.72, 6.8, 0.42, 0, 0);
    const cleanRiver = addBox(g, 56.0, 0.8, 11.2, matCleanWater, 34.0, -1.05, 13.8, 0, 0, 0, false);
    cleanRiver.name = 'cleanRiver';

    // Stylized jumping fish (`jumping_fish`) arcing out of cleanRiver
    const matFish = flatMat('#E07A3F', 0.55);
    const matFin = flatMat('#F2C94C', 0.65);
    for (let i = 0; i < 6; i++) {
      const fg = new THREE.Group();
      fg.name = i === 0 ? 'jumping_fish' : `jumping_fish_${i}`;
      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 6)), matFish);
      body.scale.set(1.6, 0.8, 0.55);
      fg.add(body);
      const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.22, 4)), matFin);
      tail.position.set(-0.32, 0, 0);
      tail.rotation.z = -Math.PI / 2;
      fg.add(tail);
      g.add(fg);
      jumpingFish.push({ group: fg, baseX: 25.5 + i * 2.8, baseZ: 10.6 + (i % 3) * 2.0, phase: i * 1.15 });
    }
  }

  // ============================================================================
  // 5. BIOGAS DIGESTER & BEDROOM POWER LOOP (`biogas_digester_dome`, `generator_to_bedroom`)
  // ============================================================================
  {
    const g = groups.biogas_digester_dome;
    const matSoil = flatMat('#7A5C43', 0.9);
    const matDome = flatMat('#3A5A6B', 0.75);
    const matSlurry = flatMat('#5C4332', 0.45);
    const matPipeYellow = flatMat('#F2C94C', 0.45, 0.2);

    // Cutaway soil pocket + sealed underground anaerobic digester dome (#3A5A6B)
    addBox(g, 6.8, 2.3, 5.2, matSoil, 12.2, -1.15, -6.0);
    const domeGeo = trackGeo(new THREE.SphereGeometry(2.25, 18, 12, 0, Math.PI, 0, Math.PI * 0.58));
    const domeShell = new THREE.Mesh(domeGeo, matDome);
    domeShell.position.set(12.2, -1.4, -6.0);
    domeShell.rotation.y = Math.PI;
    domeShell.castShadow = true;
    g.add(domeShell);

    addCyl(g, 2.0, 2.0, 0.7, 14, matSlurry, 12.2, -1.7, -6.0);

    addCyl(g, 0.14, 0.14, 1.7, 10, matPipeYellow, 12.2, 0.6, -6.0);
    addCyl(g, 0.14, 0.14, 4.8, 10, matPipeYellow, 14.5, 1.35, -6.0, 0, 0, Math.PI / 2);

    const mCount = 32;
    methaneBubblesInstanced = new THREE.InstancedMesh(
      trackGeo(new THREE.SphereGeometry(0.08, 8, 6)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#A8E6CF' })),
      mCount
    );
    for (let i = 0; i < mCount; i++) {
      methaneData.push({
        x: 10.9 + ((i * 0.53) % 2.6),
        yMin: -1.35,
        yMax: 0.35,
        z: -6.4 + ((i * 0.41) % 0.9),
        speed: 0.5 + (i % 4) * 0.15,
        phase: i * 0.45,
        s: 0.8 + (i % 3) * 0.3,
      });
    }
    methaneBubblesInstanced.name = 'methane_gas_bubbles';
    methaneBubblesInstanced.frustumCulled = false;
    g.add(methaneBubblesInstanced);
  }

  // --- 5B. Exterior Biogas Generator -> Overhead Power Lines -> Cozy Bangladeshi Bedroom ---
  {
    const g = groups.generator_to_bedroom;
    const matGenYellow = flatMat('#F2C94C', 0.45, 0.25);
    const matGenTeal = flatMat('#2E6F73', 0.48, 0.25);
    const matWallMint = flatMat('#CBE6DF', 0.88);
    const matFloorWood = flatMat('#E5C494', 0.8);
    const matBedTeal = flatMat('#2E6F73', 0.82);
    const matWire = flatMat('#1A2130', 0.6);

    generatorBodyGroup = new THREE.Group();
    generatorBodyGroup.position.set(17.2, 0, -6.0);
    addBox(generatorBodyGroup, 2.0, 0.2, 1.4, flatMat('#263849', 0.7), 0, 0.1, 0);
    addBox(generatorBodyGroup, 1.75, 1.1, 1.1, matGenYellow, 0, 0.75, 0);
    addBox(generatorBodyGroup, 0.48, 0.9, 1.15, matGenTeal, -0.45, 0.75, 0);
    addCyl(generatorBodyGroup, 0.08, 0.08, 0.7, 8, flatMat('#3D444B', 0.4, 0.5), 0.55, 1.55, -0.2);
    g.add(generatorBodyGroup);

    addCyl(g, 0.07, 0.09, 3.8, 8, flatMat('#3D444B', 0.6), 18.2, 1.9, -6.0);
    const powerCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(18.2, 3.65, -6.0),
      new THREE.Vector3(19.5, 3.1, -6.0),
      new THREE.Vector3(20.8, 3.25, -6.0)
    );
    g.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(powerCurve, 12, 0.025, 5, false)), matWire));

    // Cozy Bangladeshi Bedroom Cutaway (x = 20.4..25.8, z = -9.0..-3.4)
    addBox(g, 5.4, 0.14, 5.6, matFloorWood, 23.1, 0.07, -6.2);
    addBox(g, 5.4, 3.2, 0.18, matWallMint, 23.1, 1.67, -8.9);
    addBox(g, 0.18, 3.2, 5.6, matWallMint, 20.49, 1.67, -6.2);
    addBox(g, 5.4, 0.18, 5.6, matFloorWood, 23.1, 3.28, -6.2);

    // Spinning ceiling fan
    ceilingFanGroup = new THREE.Group();
    ceilingFanGroup.position.set(23.1, 3.02, -6.2);
    addCyl(ceilingFanGroup, 0.05, 0.05, 0.35, 8, flatMat('#3D444B', 0.4), 0, 0, 0);
    addCyl(ceilingFanGroup, 0.18, 0.18, 0.1, 12, matGenTeal, 0, -0.18, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = addBox(ceilingFanGroup, 0.18, 0.03, 0.85, flatMat('#FFFFFF', 0.7), 0, -0.18, 0, 0, a, 0);
      blade.position.x = Math.sin(a) * 0.48;
      blade.position.z = Math.cos(a) * 0.48;
    }
    g.add(ceilingFanGroup);

    // Bed + bedside nightstand + smartphone showing glowing charging icon
    addBox(g, 1.55, 0.34, 2.2, flatMat('#7A5C43', 0.85), 24.0, 0.31, -7.2);
    addBox(g, 1.45, 0.24, 2.08, matBedTeal, 24.0, 0.58, -7.2);
    addBox(g, 0.95, 0.14, 0.44, flatMat('#FFFFFF', 0.9), 24.0, 0.74, -7.95);
    addBox(g, 0.62, 0.6, 0.56, flatMat('#7A5C43', 0.85), 22.4, 0.44, -8.0);

    const chargingPhoneGroup = new THREE.Group();
    chargingPhoneGroup.name = 'charging_phone';
    chargingPhoneGroup.position.set(22.4, 0.76, -7.97);
    const phoneTex = createPhoneChargingTexture();
    texsToDispose.push(phoneTex);
    const phoneScreenMat = trackMat(new THREE.MeshBasicMaterial({ map: phoneTex }));
    addBox(chargingPhoneGroup, 0.22, 0.04, 0.36, flatMat('#1A2130', 0.4), 0, 0, 0, 0.35, 0.2, 0);
    const phoneFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.18, 0.3)), phoneScreenMat);
    phoneFace.position.set(0, 0.025, 0.01);
    phoneFace.rotation.set(-Math.PI / 2 + 0.35, 0, 0.2);
    chargingPhoneGroup.add(phoneFace);
    g.add(chargingPhoneGroup);

    anchors.bedroom_bed = createAnchor(g, 'bedroom_bed', 22.0, 0.14, -5.8, -0.3);
  }

  // ============================================================================
  // 6. WHEAT FIELD, DINING ROOM & BATHROOM LOOP
  // ============================================================================
  {
    const g = groups.bangladeshi_wheat_field;
    const matSoil = flatMat('#7A5C43', 0.94);
    const matFieldGreen = flatMat('#87B36D', 0.9);
    const matCake = flatMat('#5C4332', 0.9);
    const matWheatGold = flatMat('#F2C94C', 0.82);

    // Expansive golden-green agricultural field base cleanly right of Dining Room (x = 36..58)
    addBox(g, 21.0, 0.24, 15.0, matSoil, 46.5, 0.12, -4.5);
    addBox(g, 19.6, 0.08, 13.8, matFieldGreen, 46.6, 0.26, -4.6);

    // Dark brown dry fertilizer cakes (`dry_fertilizer_cakes`) scattered on soil
    const cakesGroup = new THREE.Group();
    cakesGroup.name = 'dry_fertilizer_cakes';
    for (let i = 0; i < 14; i++) {
      addCyl(cakesGroup, 0.24, 0.27, 0.1, 8, matCake, 38.4 + (i % 7) * 2.5, 0.32, -0.4 - Math.floor(i / 7) * 5.2);
    }
    g.add(cakesGroup);

    // 680 Instanced swaying golden wheat stalks (`growing_wheat_stalks`)
    const stalkCount = 680;
    wheatInstanced = new THREE.InstancedMesh(
      trackGeo(new THREE.ConeGeometry(0.055, 0.98, 5)),
      matWheatGold,
      stalkCount
    );
    wheatInstanced.name = 'growing_wheat_stalks';
    wheatInstanced.geometry.translate(0, 0.48, 0);
    for (let i = 0; i < stalkCount; i++) {
      const col = i % 34;
      const row = Math.floor(i / 34);
      const x = 37.8 + col * 0.52 + ((i * 0.19) % 0.18);
      const z = -10.5 + row * 0.56 + ((i * 0.23) % 0.18);
      wheatStalks.push({
        x,
        y: 0.28,
        z,
        h: 0.85 + (i % 4) * 0.14,
        phase: x * 0.45 + z * 0.35,
      });
    }
    wheatInstanced.frustumCulled = false;
    g.add(wheatInstanced);

    anchors.field_foreground = createAnchor(g, 'field_foreground', 38.2, 0.26, 1.4, -0.25);
  }

  // --- 6B. Warm Dining Room (`dining_table`) ---
  {
    const g = groups.dining_table;
    const matWallWarm = flatMat('#EFE6D5', 0.88);
    const matTrimCream = flatMat('#E5C494', 0.82);
    const matWood = flatMat('#7A5C43', 0.82);
    const matParatha = flatMat('#E07A3F', 0.72);
    const matCup = flatMat('#FFFFFF', 0.35);
    const matSteam = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.55,
      })
    );

    // Dining room cutaway (x = 29.0..34.8, z = -9.0..-3.4)
    addBox(g, 5.8, 0.14, 5.6, matTrimCream, 31.9, 0.07, -6.2);
    addBox(g, 5.8, 3.2, 0.18, matWallWarm, 31.9, 1.67, -8.9);
    addBox(g, 0.18, 3.2, 5.6, matWallWarm, 34.7, 1.67, -6.2);
    addBox(g, 5.8, 0.18, 5.6, matTrimCream, 31.9, 3.28, -6.2);

    // Wooden dining table & chairs
    addBox(g, 1.8, 0.1, 1.25, matWood, 32.1, 0.86, -6.2);
    for (const [lx, lz] of [
      [-0.75, -0.5],
      [0.75, -0.5],
      [-0.75, 0.5],
      [0.75, 0.5],
    ]) {
      addBox(g, 0.1, 0.72, 0.1, matWood, 32.1 + lx, 0.5, -6.2 + lz);
    }
    const parathaPlate = addCyl(g, 0.24, 0.2, 0.04, 14, matCup, 31.95, 0.93, -6.2);
    parathaPlate.name = 'parathaPlate';
    for (let p = 0; p < 3; p++) {
      addCyl(g, 0.18, 0.18, 0.025, 12, matParatha, 31.95 + (p - 1) * 0.02, 0.96 + p * 0.028, -6.2);
    }
    // Ceramic teacup with handle
    const teacup = addCyl(g, 0.08, 0.06, 0.12, 10, matCup, 32.45, 0.97, -6.05);
    teacup.name = 'ceramic_teacup';
    const cupHandle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.036, 0.011, 5, 10, Math.PI)), matCup);
    cupHandle.position.set(32.53, 0.97, -6.05);
    cupHandle.rotation.z = -Math.PI / 2;
    g.add(cupHandle);

    // Rising steam rings above parathaPlate (`paratha_steam_rings`)
    const steamGroup = new THREE.Group();
    steamGroup.name = 'paratha_steam_rings';
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.1 + i * 0.02, 0.014, 6, 16)), matSteam);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(31.95, 1.15, -6.2);
      steamGroup.add(ring);
      parathaSteamRings.push({ mesh: ring, baseY: 1.08, phase: i * 0.33 });
    }
    g.add(steamGroup);

    anchors.dining_chair = createAnchor(g, 'dining_chair', 30.8, 0.14, -5.8, 0.45);
  }

  // --- 6C. Hallway & Bathroom Door (`hallway_to_bathroom`) ---
  {
    const g = groups.hallway_to_bathroom;
    const matHallWall = flatMat('#CBE6DF', 0.88);
    const matTrimCream = flatMat('#E5C494', 0.82);
    const matDoorWood = flatMat('#8C5A3C', 0.82);

    // Connecting hallway between Bedroom (x=25.8) & Dining Room (x=29.0)
    addBox(g, 3.2, 0.14, 5.6, matTrimCream, 27.4, 0.07, -6.2);
    addBox(g, 3.2, 3.2, 0.18, matHallWall, 27.4, 1.67, -8.9);
    addBox(g, 3.2, 0.18, 5.6, matTrimCream, 27.4, 3.28, -6.2);

    addBox(g, 1.08, 2.18, 0.12, matDoorWood, 27.4, 1.24, -8.76);
    addCyl(g, 0.04, 0.04, 0.08, 8, flatMat('#F2C94C', 0.3, 0.6), 27.78, 1.15, -8.66, Math.PI / 2, 0, 0);

    const toiletTex = createToiletSignTexture();
    texsToDispose.push(toiletTex);
    const toiletSign = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.44, 0.44)),
      trackMat(new THREE.MeshBasicMaterial({ map: toiletTex }))
    );
    toiletSign.name = 'doorSign';
    toiletSign.position.set(27.4, 1.72, -8.69);
    g.add(toiletSign);

    anchors.dining_to_bathroom_door = createAnchor(g, 'dining_to_bathroom_door', 27.4, 0.14, -6.6, 0);
  }

  const dummyMatrixHelper = new THREE.Object3D();

  const update = (elapsedSec: number): void => {
    for (let i = 0; i < sludgeWaveMeshes.length; i++) {
      const m = sludgeWaveMeshes[i];
      const wave = Math.sin(elapsedSec * 2.6 - i * 0.85);
      m.position.y = -0.14 + wave * 0.07;
      m.scale.y = 1.0 + wave * 0.25;
    }
    for (let i = 0; i < drainSlabs.length; i++) {
      const s = drainSlabs[i];
      const ripple = Math.max(0, Math.sin(elapsedSec * 1.4 - i * 0.6));
      s.position.y = 0.07 + ripple * 0.06;
      s.rotation.z = ripple * 0.06 * (i % 2 === 0 ? 1 : -1);
    }

    // Animate falling waste packet during shot_1a / old-dhaka cycles
    if (wasteDropPacket) {
      const p = activeShotId === 'shot_1a' ? Math.min(1, Math.max(0, activeShotProgress)) : (elapsedSec * 0.42) % 1.0;
      const eased = p * p;
      wasteDropPacket.position.set(-21.2 + p * 2.1, 2.38 - eased * 2.25, -3.2 + p * 0.45);
      wasteDropPacket.rotation.set(p * 4.2, p * 2.1, p * 3.1);
    }

    if (pitLiquidMesh) {
      const surge = (Math.sin(elapsedSec * 1.3) + 1) * 0.5;
      pitLiquidMesh.scale.y = 0.65 + surge * 0.95;
      pitLiquidMesh.position.y = -1.3 + surge * 0.48;
      if (pitOverflowStream) {
        const overflowOn = surge > 0.52;
        pitOverflowStream.visible = overflowOn;
        const flowScale = overflowOn ? Math.min(1, (surge - 0.52) * 2.6) : 0.01;
        pitOverflowStream.scale.set(1, flowScale, 1);
      }
    }

    for (const item of germSpheres) {
      item.mesh.position.y = item.basePos[1] + Math.sin(elapsedSec * 2.2 + item.phase) * 0.06;
      item.mesh.rotation.y = elapsedSec * 0.8 + item.phase;
    }
    for (const r of stinkRibbons) {
      r.mesh.position.y = r.baseY + Math.sin(elapsedSec * 1.5 + r.phase) * 0.14;
      r.mesh.rotation.y = Math.sin(elapsedSec * 1.1 + r.phase) * 0.35;
    }

    if (pumpImpeller) {
      pumpImpeller.rotation.z = -elapsedSec * 6.5;
    }
    if (pumpGreenLed) {
      const pulse = 1.0 + Math.sin(elapsedSec * 4) * 0.45;
      (pumpGreenLed.material as THREE.MeshStandardMaterial).emissiveIntensity = pulse;
    }
    for (let i = 0; i < uvLightBeams.length; i++) {
      const mat = uvLightBeams[i].material as THREE.MeshBasicMaterial;
      mat.opacity = 0.18 + Math.abs(Math.sin(elapsedSec * 3.8 + i * 0.6)) * 0.28;
    }

    if (trappedTrashInstanced) {
      for (let i = 0; i < trashItems.length; i++) {
        const ti = trashItems[i];
        dummyMatrixHelper.position.set(
          ti.x,
          ti.y + Math.sin(elapsedSec * 2.8 + ti.phase) * 0.04,
          ti.z
        );
        dummyMatrixHelper.rotation.set(
          Math.sin(elapsedSec + ti.phase) * 0.15,
          ti.rot,
          Math.cos(elapsedSec * 1.3 + ti.phase) * 0.2
        );
        dummyMatrixHelper.scale.setScalar(ti.scale);
        dummyMatrixHelper.updateMatrix();
        trappedTrashInstanced.setMatrixAt(i, dummyMatrixHelper.matrix);
      }
      trappedTrashInstanced.instanceMatrix.needsUpdate = true;
    }

    if (aerationBubblesInstanced) {
      for (let i = 0; i < aeroBubbleData.length; i++) {
        const b = aeroBubbleData[i];
        const span = b.yMax - b.yMin;
        const y = b.yMin + ((elapsedSec * b.speed + b.phase) % span);
        dummyMatrixHelper.position.set(b.x + Math.sin(elapsedSec * 3 + b.phase) * 0.05, y, b.z);
        dummyMatrixHelper.rotation.set(0, 0, 0);
        dummyMatrixHelper.scale.setScalar(b.s);
        dummyMatrixHelper.updateMatrix();
        aerationBubblesInstanced.setMatrixAt(i, dummyMatrixHelper.matrix);
      }
      aerationBubblesInstanced.instanceMatrix.needsUpdate = true;
    }
    if (bacteriaInstanced) {
      for (let i = 0; i < bacteriaData.length; i++) {
        const bc = bacteriaData[i];
        const t = elapsedSec * bc.speed + bc.phase;
        dummyMatrixHelper.position.set(
          bc.cx + Math.cos(t) * bc.rx,
          bc.cy + Math.sin(t * 2) * 0.08,
          bc.cz + Math.sin(t) * bc.rz
        );
        dummyMatrixHelper.rotation.set(0.2, -t, 0.25);
        dummyMatrixHelper.scale.setScalar(1);
        dummyMatrixHelper.updateMatrix();
        bacteriaInstanced.setMatrixAt(i, dummyMatrixHelper.matrix);
      }
      bacteriaInstanced.instanceMatrix.needsUpdate = true;
    }

    for (const f of jumpingFish) {
      const cycle = ((elapsedSec * 0.75 + f.phase) % 2.4) / 2.4;
      if (cycle < 0.6) {
        const p = cycle / 0.6;
        const arc = Math.sin(p * Math.PI);
        f.group.visible = true;
        f.group.position.set(f.baseX + (p - 0.5) * 1.4, -0.75 + arc * 1.1, f.baseZ);
        f.group.rotation.z = Math.cos(p * Math.PI) * 0.9;
      } else {
        f.group.visible = false;
      }
    }

    if (methaneBubblesInstanced) {
      for (let i = 0; i < methaneData.length; i++) {
        const m = methaneData[i];
        const span = m.yMax - m.yMin;
        const y = m.yMin + ((elapsedSec * m.speed + m.phase) % span);
        dummyMatrixHelper.position.set(m.x + Math.sin(elapsedSec * 2 + m.phase) * 0.05, y, m.z);
        dummyMatrixHelper.rotation.set(0, 0, 0);
        dummyMatrixHelper.scale.setScalar(m.s);
        dummyMatrixHelper.updateMatrix();
        methaneBubblesInstanced.setMatrixAt(i, dummyMatrixHelper.matrix);
      }
      methaneBubblesInstanced.instanceMatrix.needsUpdate = true;
    }

    if (generatorBodyGroup) {
      generatorBodyGroup.position.y = Math.abs(Math.sin(elapsedSec * 28)) * 0.008;
    }
    if (ceilingFanGroup) {
      ceilingFanGroup.rotation.y = elapsedSec * 5.2;
    }

    if (wheatInstanced) {
      for (let i = 0; i < wheatStalks.length; i++) {
        const ws = wheatStalks[i];
        const sway = Math.sin(elapsedSec * 2.1 + ws.phase) * 0.16;
        dummyMatrixHelper.position.set(ws.x, ws.y, ws.z);
        dummyMatrixHelper.rotation.set(sway * 0.45, 0, sway);
        dummyMatrixHelper.scale.set(1, ws.h, 1);
        dummyMatrixHelper.updateMatrix();
        wheatInstanced.setMatrixAt(i, dummyMatrixHelper.matrix);
      }
      wheatInstanced.instanceMatrix.needsUpdate = true;
    }

    for (const st of parathaSteamRings) {
      const p = (elapsedSec * 0.55 + st.phase) % 1.0;
      st.mesh.position.y = st.baseY + p * 0.65;
      st.mesh.scale.setScalar(0.65 + p * 0.95);
      (st.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.6;
    }
  };

  // Safe-zone 9:16 vertical shot framing helper with smooth exponential camera damping
  const applyShotFrame = (
    shotId: string,
    progress01: number,
    camera?: THREE.PerspectiveCamera,
    controlsTarget?: THREE.Vector3,
    deltaSec = 1 / 30
  ): void => {
    activeShotId = shotId;
    activeShotProgress = Math.max(0, Math.min(1, progress01));
    update(activeShotProgress * 4.0);

    if (camera && controlsTarget) {
      // Smooth local safe-zone lateral clamp offset within [-1.6, 1.6]
      const safeXOffset = Math.max(-1.6, Math.min(1.6, (activeShotProgress - 0.5) * 1.2));
      const lambda = 6.5;
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        controlsTarget.x + safeXOffset,
        lambda,
        deltaSec
      );
      camera.lookAt(controlsTarget);
    }
  };

  const setGroupVisibility = (visibility: Partial<Record<WorldGroupId, boolean>>): void => {
    (Object.keys(visibility) as WorldGroupId[]).forEach((id) => {
      const grp = groups[id];
      if (grp && typeof visibility[id] === 'boolean') {
        grp.visible = visibility[id]!;
      }
    });
  };

  const dispose = (): void => {
    for (const g of geosToDispose) g.dispose();
    for (const m of matsToDispose) m.dispose();
    for (const t of texsToDispose) t.dispose();
  };

  update(0);

  return {
    root,
    groups,
    anchors,
    skyDome,
    update,
    applyShotFrame,
    setGroupVisibility,
    dispose,
  };
}
