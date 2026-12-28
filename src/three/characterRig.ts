import * as THREE from 'three';
import { CharacterMaterialLibrary, type MaterialSlot } from './materials';
import {
  CHARACTER_PRESETS,
  type ExpressionId,
  type EyewearId,
  type FacialHairId,
  type HairStyleId,
  type HandGestureId,
  type HeadwearId,
  type WardrobeConfig,
} from '../types/studio';

interface FingerChain {
  proximal: THREE.Bone;
  intermediate: THREE.Bone | null;
  distal: THREE.Bone;
}

interface HandBoneRig {
  side: 1 | -1;
  thumb: FingerChain;
  index: FingerChain;
  middle: FingerChain;
  ring: FingerChain;
  pinky: FingerChain;
  currentCurl: [number, number, number, number, number];
  targetCurl: [number, number, number, number, number];
}

const HAND_POSE_TARGETS: Record<HandGestureId, [number, number, number, number, number]> = {
  relaxed: [0.32, 0.36, 0.44, 0.5, 0.56],
  open: [0.06, 0.03, 0.03, 0.05, 0.07],
  point: [0.85, 0.03, 1.25, 1.32, 1.36],
  thumbsUp: [0.02, 1.3, 1.35, 1.35, 1.35],
  peace: [0.9, 0.03, 0.03, 1.32, 1.36],
  ok: [0.75, 0.92, 0.08, 0.08, 0.1],
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createExtrudedRoundedBox(
  w: number,
  h: number,
  d: number,
  r: number,
  bevel = 0.008
): THREE.ExtrudeGeometry {
  const shape = createRoundedRectShape(w, h, r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

function createSneakerFootGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.044, -0.056);
  s.quadraticCurveTo(-0.05, 0.02, -0.042, 0.098);
  s.quadraticCurveTo(-0.034, 0.152, 0.0, 0.156);
  s.quadraticCurveTo(0.034, 0.152, 0.042, 0.098);
  s.quadraticCurveTo(0.05, 0.02, 0.044, -0.056);
  s.quadraticCurveTo(0.0, -0.072, -0.044, -0.056);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * Accumulates multiple watertight skinned sub-meshes into one BufferGeometry
 * with material groups, exact bone indices/weights, and computed vertex normals.
 */
class SkinnedGeometryBuilder {
  private positions: number[] = [];
  private uvs: number[] = [];
  private skinIndices: number[] = [];
  private skinWeights: number[] = [];
  private indicesByMat: Map<number, number[]> = new Map();

  private pushIndex(matIdx: number, a: number, b: number, c: number): void {
    let arr = this.indicesByMat.get(matIdx);
    if (!arr) {
      arr = [];
      this.indicesByMat.set(matIdx, arr);
    }
    arr.push(a, b, c);
  }

  public addLatheStrip(params: {
    rings: Array<{
      y: number;
      rx: number;
      rz: number;
      cx?: number;
      cz?: number;
      v: number;
      bones: [number, number, number, number];
      weights: [number, number, number, number];
    }>;
    radialSegments: number;
    matIdxPerSegment?: (segIdx: number) => number;
    defaultMatIdx?: number;
  }): void {
    const { rings, radialSegments, matIdxPerSegment, defaultMatIdx = 0 } = params;
    const baseVertex = this.positions.length / 3;
    const stride = radialSegments + 1;

    for (let j = 0; j < rings.length; j++) {
      const ring = rings[j];
      const cx = ring.cx ?? 0;
      const cz = ring.cz ?? 0;
      for (let i = 0; i <= radialSegments; i++) {
        const u = i / radialSegments;
        const theta = (u - 0.5) * Math.PI * 2;
        const x = cx + Math.sin(theta) * ring.rx;
        const z = cz + Math.cos(theta) * ring.rz;

        this.positions.push(x, ring.y, z);
        this.uvs.push(u, ring.v);
        this.skinIndices.push(...ring.bones);
        this.skinWeights.push(...ring.weights);
      }
    }

    for (let j = 0; j < rings.length - 1; j++) {
      const matIdx = matIdxPerSegment ? matIdxPerSegment(j) : defaultMatIdx;
      for (let i = 0; i < radialSegments; i++) {
        const v00 = baseVertex + j * stride + i;
        const v01 = baseVertex + j * stride + (i + 1);
        const v10 = baseVertex + (j + 1) * stride + i;
        const v11 = baseVertex + (j + 1) * stride + (i + 1);
        this.pushIndex(matIdx, v00, v01, v11);
        this.pushIndex(matIdx, v00, v11, v10);
      }
    }
  }

  public addStaticGeometryWeighted(
    geo: THREE.BufferGeometry,
    boneIndex: number,
    matIdx: number,
    offset?: [number, number, number],
    scale?: [number, number, number]
  ): void {
    const nonIdx = geo.index ? geo.toNonIndexed() : geo;
    const posAttr = nonIdx.getAttribute('position');
    const uvAttr = nonIdx.getAttribute('uv');
    const baseVertex = this.positions.length / 3;
    const [ox, oy, oz] = offset ?? [0, 0, 0];
    const [sx, sy, sz] = scale ?? [1, 1, 1];

    for (let i = 0; i < posAttr.count; i++) {
      this.positions.push(
        posAttr.getX(i) * sx + ox,
        posAttr.getY(i) * sy + oy,
        posAttr.getZ(i) * sz + oz
      );
      if (uvAttr) {
        this.uvs.push(uvAttr.getX(i), uvAttr.getY(i));
      } else {
        this.uvs.push(0.5, 0.5);
      }
      this.skinIndices.push(boneIndex, 0, 0, 0);
      this.skinWeights.push(1, 0, 0, 0);
    }

    for (let i = 0; i < posAttr.count; i += 3) {
      this.pushIndex(matIdx, baseVertex + i, baseVertex + i + 1, baseVertex + i + 2);
    }
    if (nonIdx !== geo) nonIdx.dispose();
  }

  public build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeights, 4));

    const mergedIndices: number[] = [];
    const sortedMatKeys = Array.from(this.indicesByMat.keys()).sort((a, b) => a - b);
    for (const matIdx of sortedMatKeys) {
      const list = this.indicesByMat.get(matIdx)!;
      const start = mergedIndices.length;
      for (let k = 0; k < list.length; k++) {
        mergedIndices.push(list[k]);
      }
      geo.addGroup(start, list.length, matIdx);
    }

    geo.setIndex(mergedIndices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
}

export class CharacterRig {
  public readonly root: THREE.Group;
  public readonly skeleton: THREE.Skeleton;
  public readonly bones: Record<string, THREE.Bone> = {};

  // Primary named bones for quick access & AnimationMixer compatibility
  public readonly pelvis: THREE.Bone;
  public readonly spine: THREE.Bone;
  public readonly chest: THREE.Bone;
  public readonly neck: THREE.Bone;
  public readonly head: THREE.Bone;

  public readonly leftShoulder: THREE.Bone;
  public readonly leftUpperArm: THREE.Bone;
  public readonly leftForearm: THREE.Bone;
  public readonly leftHand: THREE.Bone;

  public readonly rightShoulder: THREE.Bone;
  public readonly rightUpperArm: THREE.Bone;
  public readonly rightForearm: THREE.Bone;
  public readonly rightHand: THREE.Bone;

  public readonly leftHip: THREE.Bone;
  public readonly leftShin: THREE.Bone;
  public readonly leftFoot: THREE.Bone;
  public readonly leftToes: THREE.Bone;

  public readonly rightHip: THREE.Bone;
  public readonly rightShin: THREE.Bone;
  public readonly rightFoot: THREE.Bone;
  public readonly rightToes: THREE.Bone;

  public readonly studioStool: THREE.Group;

  private readonly mats: CharacterMaterialLibrary;
  private readonly baseBodyMesh: THREE.SkinnedMesh;
  private readonly baseBodyOutline: THREE.SkinnedMesh;
  private readonly shirtMesh: THREE.SkinnedMesh;
  private readonly shirtOutline: THREE.SkinnedMesh;
  private readonly pantsMesh: THREE.SkinnedMesh;
  private readonly pantsOutline: THREE.SkinnedMesh;
  private readonly lungiMesh: THREE.SkinnedMesh;
  private readonly lungiOutline: THREE.SkinnedMesh;
  private readonly beltMesh: THREE.SkinnedMesh;
  private readonly beltOutline: THREE.SkinnedMesh;
  private readonly leftShoeGroup: THREE.Group;
  private readonly rightShoeGroup: THREE.Group;
  private readonly hoodCollarGroup: THREE.Group;
  private readonly gamchaGroup: THREE.Group;
  private readonly lungiKnotGroup: THREE.Group;

  private readonly outlineObjects: THREE.Object3D[] = [];
  private readonly geometriesToDispose: THREE.BufferGeometry[] = [];
  private readonly eyewearGroups: Record<Exclude<EyewearId, 'none'>, THREE.Group> = {} as Record<
    Exclude<EyewearId, 'none'>,
    THREE.Group
  >;
  private readonly headwearGroups: Record<Exclude<HeadwearId, 'none'>, THREE.Group> = {} as Record<
    Exclude<HeadwearId, 'none'>,
    THREE.Group
  >;
  private readonly hairGroups: Record<HairStyleId, THREE.Group> = {} as Record<
    HairStyleId,
    THREE.Group
  >;
  private readonly hairTopTuckGroups: THREE.Group[] = [];
  private readonly facialHairGroups: Record<Exclude<FacialHairId, 'none'>, THREE.Group> =
    {} as Record<Exclude<FacialHairId, 'none'>, THREE.Group>;
  private readonly eyelashGroup: THREE.Group;
  private readonly watchGroup: THREE.Group;

  // Facial parts
  private readonly leftEyeLid: THREE.Mesh;
  private readonly rightEyeLid: THREE.Mesh;
  private readonly leftBrow: THREE.Mesh;
  private readonly rightBrow: THREE.Mesh;
  private readonly mouthSmile: THREE.Group;
  private readonly mouthGrin: THREE.Group;
  private readonly mouthSurprised: THREE.Mesh;
  private readonly mouthSad: THREE.Mesh;
  private readonly mouthWhistle: THREE.Mesh;
  private readonly maskGroup: THREE.Group;
  private readonly mouthAnchor: THREE.Group;

  private readonly leftHandRig: HandBoneRig;
  private readonly rightHandRig: HandBoneRig;

  private currentExpression: ExpressionId = 'smile';
  private blinkAmount = 0;

  // Bone index lookup for skinning
  private readonly boneList: THREE.Bone[] = [];
  private readonly boneIndexMap: Map<string, number> = new Map();

  constructor(mats: CharacterMaterialLibrary) {
    this.mats = mats;
    this.root = new THREE.Group();
    this.root.name = 'root';

    // 1. Build Full Standard Human Skeleton (59 Bones: Core + Limbs + 28 Fingers + 12 Toes)
    this.pelvis = this.createBone('Hips', this.root, [0, 0.86, 0]);
    this.spine = this.createBone('Spine', this.pelvis, [0, 0.06, 0]);
    this.chest = this.createBone('Chest', this.spine, [0, 0.16, 0]);
    this.neck = this.createBone('Neck', this.chest, [0, 0.27, 0]);
    this.head = this.createBone('Head', this.neck, [0, 0.09, 0]);

    // Left Arm + 14 Finger Bones
    this.leftShoulder = this.createBone('LeftShoulder', this.chest, [0.11, 0.21, 0]);
    this.leftUpperArm = this.createBone('LeftUpperArm', this.leftShoulder, [0.095, 0, 0]);
    this.leftForearm = this.createBone('LeftLowerArm', this.leftUpperArm, [0, -0.245, 0]);
    this.leftHand = this.createBone('LeftHand', this.leftForearm, [0, -0.23, 0]);
    this.leftHandRig = this.createHandBones(this.leftHand, 'Left', 1);

    // Right Arm + 14 Finger Bones
    this.rightShoulder = this.createBone('RightShoulder', this.chest, [-0.11, 0.21, 0]);
    this.rightUpperArm = this.createBone('RightUpperArm', this.rightShoulder, [-0.095, 0, 0]);
    this.rightForearm = this.createBone('RightLowerArm', this.rightUpperArm, [0, -0.245, 0]);
    this.rightHand = this.createBone('RightHand', this.rightForearm, [0, -0.23, 0]);
    this.rightHandRig = this.createHandBones(this.rightHand, 'Right', -1);

    // Left Leg + Foot + Toes (6 toe bones)
    this.leftHip = this.createBone('LeftUpperLeg', this.pelvis, [0.095, -0.04, 0]);
    this.leftShin = this.createBone('LeftLowerLeg', this.leftHip, [0, -0.37, 0]);
    this.leftFoot = this.createBone('LeftFoot', this.leftShin, [0, -0.36, 0]);
    this.leftToes = this.createBone('LeftToes', this.leftFoot, [0, -0.068, 0.092]);
    this.createToeBones(this.leftToes, 'Left', 1);

    // Right Leg + Foot + Toes (6 toe bones)
    this.rightHip = this.createBone('RightUpperLeg', this.pelvis, [-0.095, -0.04, 0]);
    this.rightShin = this.createBone('RightLowerLeg', this.rightHip, [0, -0.37, 0]);
    this.rightFoot = this.createBone('RightFoot', this.rightShin, [0, -0.36, 0]);
    this.rightToes = this.createBone('RightToes', this.rightFoot, [0, -0.068, 0.092]);
    this.createToeBones(this.rightToes, 'Right', -1);

    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.boneList);

    // 2. Build Complete Watertight Base Body SkinnedMesh (with modesty swim shorts & bare feet + toes)
    const baseBodyGeo = this.trackGeo(this.buildBaseBodyGeometry());
    this.baseBodyMesh = new THREE.SkinnedMesh(baseBodyGeo, [
      this.mats.skin.toon,
      this.mats.swimShorts.toon,
    ]);
    this.baseBodyMesh.name = 'BaseBody';
    this.baseBodyMesh.castShadow = true;
    this.baseBodyMesh.receiveShadow = true;
    this.baseBodyMesh.frustumCulled = false;
    this.baseBodyMesh.bind(this.skeleton);
    this.root.add(this.baseBodyMesh);

    this.baseBodyOutline = new THREE.SkinnedMesh(baseBodyGeo, this.mats.skinnedOutlineMaterial);
    this.baseBodyOutline.name = 'BaseBody_Outline';
    this.baseBodyOutline.frustumCulled = false;
    this.baseBodyOutline.bind(this.skeleton);
    this.root.add(this.baseBodyOutline);
    this.outlineObjects.push(this.baseBodyOutline);

    // 3. Build Removable Pants SkinnedMesh (exact shared weights + radial clearance +0.010)
    const pantsGeo = this.trackGeo(this.buildPantsGeometry());
    this.pantsMesh = new THREE.SkinnedMesh(pantsGeo, this.mats.pants.toon);
    this.pantsMesh.name = 'Layer_Pants';
    this.mats.bind(this.pantsMesh, this.mats.pants);
    this.pantsMesh.castShadow = true;
    this.pantsMesh.receiveShadow = true;
    this.pantsMesh.frustumCulled = false;
    this.pantsMesh.bind(this.skeleton);
    this.root.add(this.pantsMesh);

    this.pantsOutline = new THREE.SkinnedMesh(pantsGeo, this.mats.skinnedOutlineMaterial);
    this.pantsOutline.name = 'Layer_Pants_Outline';
    this.pantsOutline.frustumCulled = false;
    this.pantsOutline.bind(this.skeleton);
    this.root.add(this.pantsOutline);
    this.outlineObjects.push(this.pantsOutline);

    // 3b. Build Removable Single-Tube Wrapped Bangladeshi Lungi SkinnedMesh
    const lungiGeo = this.trackGeo(this.buildLungiGeometry());
    this.lungiMesh = new THREE.SkinnedMesh(lungiGeo, this.mats.pants.toon);
    this.lungiMesh.name = 'Layer_Lungi';
    this.mats.bind(this.lungiMesh, this.mats.pants);
    this.lungiMesh.castShadow = true;
    this.lungiMesh.receiveShadow = true;
    this.lungiMesh.frustumCulled = false;
    this.lungiMesh.bind(this.skeleton);
    this.lungiMesh.visible = false;
    this.root.add(this.lungiMesh);

    this.lungiOutline = new THREE.SkinnedMesh(lungiGeo, this.mats.skinnedOutlineMaterial);
    this.lungiOutline.name = 'Layer_Lungi_Outline';
    this.lungiOutline.frustumCulled = false;
    this.lungiOutline.bind(this.skeleton);
    this.lungiOutline.visible = false;
    this.root.add(this.lungiOutline);
    this.outlineObjects.push(this.lungiOutline);

    // 4. Build Removable Belt SkinnedMesh (contoured waist band + buckle at +0.014 clearance)
    const beltGeo = this.trackGeo(this.buildBeltGeometry());
    this.beltMesh = new THREE.SkinnedMesh(beltGeo, [
      this.mats.belt.toon,
      this.mats.metalTrim,
    ]);
    this.beltMesh.name = 'Layer_Belt';
    this.beltMesh.castShadow = true;
    this.beltMesh.receiveShadow = true;
    this.beltMesh.frustumCulled = false;
    this.beltMesh.bind(this.skeleton);
    this.root.add(this.beltMesh);

    this.beltOutline = new THREE.SkinnedMesh(beltGeo, this.mats.skinnedOutlineMaterial);
    this.beltOutline.name = 'Layer_Belt_Outline';
    this.beltOutline.frustumCulled = false;
    this.beltOutline.bind(this.skeleton);
    this.root.add(this.beltOutline);
    this.outlineObjects.push(this.beltOutline);

    // 5. Build Removable Shirt SkinnedMesh (tucked waist + chest + long sleeves at +0.015/+0.009 clearance)
    const shirtGeo = this.trackGeo(this.buildShirtGeometry());
    this.shirtMesh = new THREE.SkinnedMesh(shirtGeo, this.mats.shirt.toon);
    this.shirtMesh.name = 'Layer_Shirt';
    this.mats.bind(this.shirtMesh, this.mats.shirt);
    this.shirtMesh.castShadow = true;
    this.shirtMesh.receiveShadow = true;
    this.shirtMesh.frustumCulled = false;
    this.shirtMesh.bind(this.skeleton);
    this.root.add(this.shirtMesh);

    this.shirtOutline = new THREE.SkinnedMesh(shirtGeo, this.mats.skinnedOutlineMaterial);
    this.shirtOutline.name = 'Layer_Shirt_Outline';
    this.shirtOutline.frustumCulled = false;
    this.shirtOutline.bind(this.skeleton);
    this.root.add(this.shirtOutline);
    this.outlineObjects.push(this.shirtOutline);

    // Optional Hood Collar around neck top (attached cleanly to Chest above shirt neckline)
    this.hoodCollarGroup = new THREE.Group();
    const hoodGeo = this.trackGeo(new THREE.TorusGeometry(0.088, 0.03, 12, 22, Math.PI * 1.35));
    const hood = this.addPart(this.hoodCollarGroup, hoodGeo, this.mats.topPrimary, true, 1.045);
    hood.position.set(0, 0.268, -0.022);
    hood.rotation.set(Math.PI * 0.45, 0, Math.PI * 0.82);
    this.chest.add(this.hoodCollarGroup);

    // Optional Bangladeshi checkered Gamcha shoulder scarf (attached to Chest for natural motion)
    this.gamchaGroup = this.buildGamchaScarf();
    this.chest.add(this.gamchaGroup);

    // Optional folded Lungi waist knot (attached to Hips when wearing village-panjabi)
    this.lungiKnotGroup = this.buildLungiWaistKnot();
    this.pelvis.add(this.lungiKnotGroup);

    // 6. Build Head, Face, Hairstyles, Eyewear, Headwear & Facial Hair on Head bone
    const facial = this.buildHeadAndFace();
    this.leftEyeLid = facial.leftEyeLid;
    this.rightEyeLid = facial.rightEyeLid;
    this.leftBrow = facial.leftBrow;
    this.rightBrow = facial.rightBrow;
    this.mouthSmile = facial.mouthSmile;
    this.mouthGrin = facial.mouthGrin;
    this.mouthSurprised = facial.mouthSurprised;
    this.mouthSad = facial.mouthSad;
    this.mouthWhistle = facial.mouthWhistle;
    this.maskGroup = facial.maskGroup;
    this.mouthAnchor = facial.mouthAnchor;
    this.eyelashGroup = facial.eyelashGroup;

    // 7. Removable Wristwatch on LeftLowerArm
    this.watchGroup = this.buildWristWatch();
    this.leftForearm.add(this.watchGroup);

    // 8. Removable Sneakers on LeftFoot & RightFoot
    this.leftShoeGroup = this.buildShoeGroup();
    this.leftFoot.add(this.leftShoeGroup);
    this.rightShoeGroup = this.buildShoeGroup();
    this.rightFoot.add(this.rightShoeGroup);

    // 9. Studio Stool for Sit Pose
    this.studioStool = this.buildStudioStool();
    this.studioStool.visible = false;
    this.root.add(this.studioStool);

    this.setExpression('smile');
  }

  private createBone(name: string, parent: THREE.Object3D, pos: [number, number, number]): THREE.Bone {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(pos[0], pos[1], pos[2]);
    parent.add(bone);
    const idx = this.boneList.length;
    this.boneList.push(bone);
    this.boneIndexMap.set(name, idx);
    this.bones[name] = bone;
    return bone;
  }

  private bIdx(name: string): number {
    return this.boneIndexMap.get(name) ?? 0;
  }

  private createHandBones(handBone: THREE.Bone, prefix: 'Left' | 'Right', side: 1 | -1): HandBoneRig {
    const make3 = (finger: string, zOff: number, len: number): FingerChain => {
      const proximal = this.createBone(`${prefix}${finger}Proximal`, handBone, [0, -0.052, zOff]);
      const intermediate = this.createBone(`${prefix}${finger}Intermediate`, proximal, [
        0,
        -len * 0.45,
        0,
      ]);
      const distal = this.createBone(`${prefix}${finger}Distal`, intermediate, [0, -len * 0.35, 0]);
      return { proximal, intermediate, distal };
    };

    const thumbProx = this.createBone(`${prefix}ThumbProximal`, handBone, [
      side * -0.006,
      -0.022,
      0.026,
    ]);
    thumbProx.rotation.x = -0.52;
    thumbProx.rotation.z = side * -0.22;
    const thumbDist = this.createBone(`${prefix}ThumbDistal`, thumbProx, [0, -0.018, 0]);

    return {
      side,
      thumb: { proximal: thumbProx, intermediate: null, distal: thumbDist },
      index: make3('Index', 0.018, 0.042),
      middle: make3('Middle', 0.006, 0.046),
      ring: make3('Ring', -0.006, 0.042),
      pinky: make3('Little', -0.018, 0.034),
      currentCurl: [...HAND_POSE_TARGETS.relaxed],
      targetCurl: [...HAND_POSE_TARGETS.relaxed],
    };
  }

  private createToeBones(toesBone: THREE.Bone, prefix: 'Left' | 'Right', side: 1 | -1): void {
    // Inner big toe -> outer pinky toe
    const offsets: Array<[string, number]> = [
      ['BigToe', -side * 0.023],
      ['IndexToe', -side * 0.009],
      ['MiddleToe', side * 0.004],
      ['RingToe', side * 0.016],
      ['LittleToe', side * 0.026],
    ];
    for (const [toeName, xOff] of offsets) {
      this.createBone(`${prefix}${toeName}`, toesBone, [xOff, 0, 0.002]);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometriesToDispose.push(g);
    return g;
  }

  private addPart(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    slot: MaterialSlot,
    withOutline = true,
    outlineScale = 1.04
  ): THREE.Mesh {
    this.trackGeo(geo);
    const mesh = new THREE.Mesh(geo);
    this.mats.bind(mesh, slot);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (withOutline) {
      const outline = new THREE.Mesh(geo, this.mats.outlineMaterial);
      outline.scale.setScalar(outlineScale);
      outline.castShadow = false;
      outline.receiveShadow = false;
      mesh.add(outline);
      this.outlineObjects.push(outline);
    }
    return mesh;
  }

  // Shared torso weighting helper so BaseBody, Pants, Belt, and Shirt deform 100% identically!
  private torsoWeights(y: number): {
    bones: [number, number, number, number];
    weights: [number, number, number, number];
  } {
    const bHips = this.bIdx('Hips');
    const bSpine = this.bIdx('Spine');
    const bChest = this.bIdx('Chest');
    const bNeck = this.bIdx('Neck');

    if (y <= 0.87) {
      return { bones: [bHips, bSpine, bChest, bNeck], weights: [1, 0, 0, 0] };
    } else if (y < 0.98) {
      const t = smoothstep(0.87, 0.98, y);
      return { bones: [bHips, bSpine, bChest, bNeck], weights: [1 - t, t, 0, 0] };
    } else if (y < 1.12) {
      const t = smoothstep(0.98, 1.12, y);
      return { bones: [bHips, bSpine, bChest, bNeck], weights: [0, 1 - t, t, 0] };
    } else if (y < 1.335) {
      return { bones: [bHips, bSpine, bChest, bNeck], weights: [0, 0, 1, 0] };
    } else {
      const t = smoothstep(1.335, 1.375, y);
      return { bones: [bHips, bSpine, bChest, bNeck], weights: [0, 0, 1 - t, t] };
    }
  }

  private legWeights(
    y: number,
    hipBone: number,
    kneeBone: number,
    ankleBone: number
  ): {
    bones: [number, number, number, number];
    weights: [number, number, number, number];
  } {
    const bHips = this.bIdx('Hips');
    if (y >= 0.78) {
      const t = smoothstep(0.78, 0.84, y);
      return { bones: [hipBone, bHips, kneeBone, ankleBone], weights: [1 - t * 0.45, t * 0.45, 0, 0] };
    } else if (y > 0.50) {
      return { bones: [hipBone, kneeBone, ankleBone, bHips], weights: [1, 0, 0, 0] };
    } else if (y > 0.40) {
      const t = smoothstep(0.50, 0.40, y);
      return { bones: [hipBone, kneeBone, ankleBone, bHips], weights: [1 - t, t, 0, 0] };
    } else if (y > 0.13) {
      return { bones: [hipBone, kneeBone, ankleBone, bHips], weights: [0, 1, 0, 0] };
    } else {
      const t = smoothstep(0.13, 0.08, y);
      return { bones: [hipBone, kneeBone, ankleBone, bHips], weights: [0, 1 - t, t, 0] };
    }
  }

  private armWeights(
    y: number,
    chestBone: number,
    shoulderBone: number,
    upperBone: number,
    foreBone: number,
    handBone: number
  ): {
    bones: [number, number, number, number];
    weights: [number, number, number, number];
  } {
    if (y >= 1.295) {
      const t = smoothstep(1.295, 1.335, y);
      return { bones: [upperBone, shoulderBone, chestBone, foreBone], weights: [1 - t * 0.5, t * 0.3, t * 0.2, 0] };
    } else if (y >= 1.255) {
      const t = smoothstep(1.255, 1.295, y);
      return { bones: [upperBone, shoulderBone, chestBone, foreBone], weights: [1 - t * 0.15, t * 0.15, 0, 0] };
    } else if (y > 1.095) {
      return { bones: [upperBone, foreBone, handBone, chestBone], weights: [1, 0, 0, 0] };
    } else if (y > 0.995) {
      const t = smoothstep(1.095, 0.995, y);
      return { bones: [upperBone, foreBone, handBone, chestBone], weights: [1 - t, t, 0, 0] };
    } else if (y > 0.85) {
      return { bones: [upperBone, foreBone, handBone, chestBone], weights: [0, 1, 0, 0] };
    } else {
      const t = smoothstep(0.85, 0.815, y);
      return { bones: [upperBone, foreBone, handBone, chestBone], weights: [0, 1 - t, t, 0] };
    }
  }

  private readonly torsoProfile: Array<[number, number]> = [
    [0.001, 0.78],
    [0.095, 0.788],
    [0.142, 0.818],
    [0.154, 0.86],
    [0.155, 0.905],
    [0.152, 0.942], // waist line
    [0.154, 0.99],
    [0.162, 1.05],
    [0.170, 1.11],
    [0.179, 1.18],
    [0.184, 1.25],
    [0.166, 1.305],
    [0.084, 1.34],
    [0.056, 1.355],
  ];

  private buildBaseBodyGeometry(): THREE.BufferGeometry {
    const builder = new SkinnedGeometryBuilder();
    const MAT_SKIN = 0;
    const MAT_SHORTS = 1;

    // 1. Torso + Neck (seamless up into Head)
    const torsoRings = [
      ...this.torsoProfile.map(([r, y]) => ({
        y,
        rx: r * 1.10,
        rz: r * 0.70,
        v: (y - 0.78) / 0.67,
        ...this.torsoWeights(y),
      })),
      {
        y: 1.44,
        rx: 0.051,
        rz: 0.048,
        v: 0.98,
        bones: [this.bIdx('Neck'), this.bIdx('Head'), 0, 0] as [number, number, number, number],
        weights: [0.4, 0.6, 0, 0] as [number, number, number, number],
      },
      {
        y: 1.46,
        rx: 0.001,
        rz: 0.001,
        v: 1.0,
        bones: [this.bIdx('Head'), 0, 0, 0] as [number, number, number, number],
        weights: [1, 0, 0, 0] as [number, number, number, number],
      },
    ];
    builder.addLatheStrip({
      rings: torsoRings,
      radialSegments: 32,
      // y <= 0.905 (rings 0..4) are modesty swim shorts; above that is skin!
      matIdxPerSegment: (seg) => (seg < 4 ? MAT_SHORTS : MAT_SKIN),
    });

    // 2. Left & Right Seamless Legs + Bare Feet + 5 Articulated Toes
    const legSpecs: Array<{ side: 1 | -1; prefix: 'Left' | 'Right' }> = [
      { side: 1, prefix: 'Left' },
      { side: -1, prefix: 'Right' },
    ];

    for (const { side, prefix } of legSpecs) {
      const cx = side * 0.095;
      const hipB = this.bIdx(`${prefix}UpperLeg`);
      const kneeB = this.bIdx(`${prefix}LowerLeg`);
      const footB = this.bIdx(`${prefix}Foot`);
      const toesB = this.bIdx(`${prefix}Toes`);

      // Leg rings from ankle (y=0.075) up to hip ball inside pelvis (y=0.845)
      const legHeights: Array<[number, number]> = [
        [0.036, 0.075],
        [0.038, 0.11],
        [0.041, 0.16],
        [0.045, 0.24],
        [0.049, 0.34],
        [0.050, 0.41],
        [0.051, 0.45], // knee
        [0.052, 0.49],
        [0.056, 0.58],
        [0.061, 0.68],
        [0.063, 0.72], // swim shorts hem
        [0.064, 0.78],
        [0.062, 0.825],
        [0.001, 0.845],
      ];

      const legRings = legHeights.map(([r, y]) => ({
        y,
        rx: r,
        rz: r,
        cx,
        v: (y - 0.075) / 0.77,
        ...this.legWeights(y, hipB, kneeB, footB),
      }));

      builder.addLatheStrip({
        rings: legRings,
        radialSegments: 20,
        // Top segments (y >= 0.72, indices >= 10) are modesty swim shorts matching pelvis!
        matIdxPerSegment: (seg) => (seg >= 10 ? MAT_SHORTS : MAT_SKIN),
      });

      // Bare Foot Arch (y = 0.0..0.078, z = -0.046..+0.095)
      const footGeo = createExtrudedRoundedBox(0.074, 0.042, 0.138, 0.022, 0.008);
      builder.addStaticGeometryWeighted(footGeo, footB, MAT_SKIN, [cx, 0.021, 0.024]);
      footGeo.dispose();

      // Heel dome bridging ankle to sole
      const ankleCapGeo = new THREE.SphereGeometry(0.037, 14, 10);
      builder.addStaticGeometryWeighted(ankleCapGeo, footB, MAT_SKIN, [cx, 0.055, 0.002]);
      ankleCapGeo.dispose();

      // Forefoot bridge to toe base
      const ballGeo = new THREE.SphereGeometry(0.036, 12, 10);
      builder.addStaticGeometryWeighted(ballGeo, toesB, MAT_SKIN, [cx, 0.02, 0.088], [1.02, 0.56, 0.8]);
      ballGeo.dispose();

      // 5 Articulated Toes (Big Toe inner -> Little Toe outer)
      const toeDefs: Array<[string, number, number, number]> = [
        ['BigToe', -side * 0.023, 0.0095, 0.034],
        ['IndexToe', -side * 0.009, 0.0072, 0.032],
        ['MiddleToe', side * 0.004, 0.0068, 0.029],
        ['RingToe', side * 0.016, 0.0063, 0.025],
        ['LittleToe', side * 0.026, 0.0057, 0.020],
      ];

      for (const [toeName, xOff, rad, len] of toeDefs) {
        const toeBoneIdx = this.bIdx(`${prefix}${toeName}`);
        const toeGeo = new THREE.CapsuleGeometry(rad, len * 0.55, 4, 8);
        toeGeo.rotateX(Math.PI / 2);
        builder.addStaticGeometryWeighted(
          toeGeo,
          toeBoneIdx,
          MAT_SKIN,
          [cx + xOff, rad + 0.001, 0.095 + len * 0.45]
        );
        toeGeo.dispose();
      }
    }

    // 3. Left & Right Seamless Arms + Hands + 5 Articulated Fingers
    const armSpecs: Array<{ side: 1 | -1; prefix: 'Left' | 'Right'; handRig: HandBoneRig }> = [
      { side: 1, prefix: 'Left', handRig: this.leftHandRig },
      { side: -1, prefix: 'Right', handRig: this.rightHandRig },
    ];

    for (const { side, prefix, handRig } of armSpecs) {
      const cx = side * 0.205;
      const chestB = this.bIdx('Chest');
      const shB = this.bIdx(`${prefix}Shoulder`);
      const upB = this.bIdx(`${prefix}UpperArm`);
      const foB = this.bIdx(`${prefix}LowerArm`);
      const haB = this.bIdx(`${prefix}Hand`);

      const armHeights: Array<[number, number]> = [
        [0.022, 0.815], // wrist
        [0.027, 0.86],
        [0.032, 0.94],
        [0.035, 1.01],
        [0.036, 1.045], // elbow
        [0.037, 1.08],
        [0.041, 1.18],
        [0.043, 1.26],
        [0.042, 1.29], // shoulder pivot
        [0.034, 1.32],
        [0.001, 1.335],
      ];

      const armRings = armHeights.map(([r, y]) => ({
        y,
        rx: r,
        rz: r,
        cx,
        v: (y - 0.815) / 0.52,
        ...this.armWeights(y, chestB, shB, upB, foB, haB),
      }));

      builder.addLatheStrip({
        rings: armRings,
        radialSegments: 16,
        defaultMatIdx: MAT_SKIN,
      });

      // Palm weighted to Hand bone
      const palmGeo = createExtrudedRoundedBox(0.03, 0.056, 0.05, 0.01, 0.004);
      builder.addStaticGeometryWeighted(palmGeo, haB, MAT_SKIN, [cx, 0.815 - 0.028, 0.003]);
      palmGeo.dispose();

      // Fingers weighted to real finger bones
      const fingerSpecs: Array<{
        chain: FingerChain;
        zOff: number;
        len: number;
        rad: number;
        isThumb?: boolean;
      }> = [
        { chain: handRig.index, zOff: 0.018, len: 0.042, rad: 0.0074 },
        { chain: handRig.middle, zOff: 0.006, len: 0.046, rad: 0.0074 },
        { chain: handRig.ring, zOff: -0.006, len: 0.042, rad: 0.0071 },
        { chain: handRig.pinky, zOff: -0.018, len: 0.034, rad: 0.0065 },
        { chain: handRig.thumb, zOff: 0.026, len: 0.034, rad: 0.008, isThumb: true },
      ];

      for (const f of fingerSpecs) {
        if (f.isThumb) {
          const pIdx = this.bIdx(f.chain.proximal.name);
          const dIdx = this.bIdx(f.chain.distal.name);
          const g1 = new THREE.CapsuleGeometry(f.rad, f.len * 0.45, 4, 8);
          g1.rotateX(-0.52);
          g1.rotateZ(side * -0.22);
          builder.addStaticGeometryWeighted(g1, pIdx, MAT_SKIN, [
            cx + side * -0.006,
            0.815 - 0.032,
            0.032,
          ]);
          g1.dispose();

          const g2 = new THREE.CapsuleGeometry(f.rad * 0.86, f.len * 0.35, 4, 8);
          g2.rotateX(-0.52);
          g2.rotateZ(side * -0.22);
          builder.addStaticGeometryWeighted(g2, dIdx, MAT_SKIN, [
            cx + side * -0.01,
            0.815 - 0.046,
            0.041,
          ]);
          g2.dispose();
        } else {
          const pIdx = this.bIdx(f.chain.proximal.name);
          const mIdx = this.bIdx(f.chain.intermediate!.name);
          const dIdx = this.bIdx(f.chain.distal.name);

          const y0 = 0.815 - 0.052;
          const s1 = f.len * 0.45;
          const s2 = f.len * 0.35;
          const s3 = f.len * 0.28;

          const g1 = new THREE.CapsuleGeometry(f.rad, s1 * 0.7, 4, 8);
          builder.addStaticGeometryWeighted(g1, pIdx, MAT_SKIN, [cx, y0 - s1 * 0.5, f.zOff]);
          g1.dispose();

          const g2 = new THREE.CapsuleGeometry(f.rad * 0.92, s2 * 0.7, 4, 8);
          builder.addStaticGeometryWeighted(g2, mIdx, MAT_SKIN, [cx, y0 - s1 - s2 * 0.5, f.zOff]);
          g2.dispose();

          const g3 = new THREE.CapsuleGeometry(f.rad * 0.84, s3 * 0.7, 4, 8);
          builder.addStaticGeometryWeighted(g3, dIdx, MAT_SKIN, [
            cx,
            y0 - s1 - s2 - s3 * 0.5,
            f.zOff,
          ]);
          g3.dispose();
        }
      }
    }

    return builder.build();
  }

  private buildPantsGeometry(): THREE.BufferGeometry {
    const builder = new SkinnedGeometryBuilder();
    const PAD = 0.010; // Radial clearance outside BaseBody (+0.000) and outside tucked shirt (+0.005)

    // 1. Pants pelvis / waistband (y = 0.78..0.942), mapped to upper half of pantsTexture (v = 0.5..1.0)
    const pelvisProfile = this.torsoProfile.filter(([, y]) => y <= 0.945);
    const pelvisRings = [
      ...pelvisProfile.map(([r, y]) => ({
        y,
        rx: (r + PAD) * 1.10,
        rz: (r + PAD) * 0.70,
        v: 0.5 + ((y - 0.78) / 0.162) * 0.5,
        ...this.torsoWeights(y),
      })),
      // Clean inward waistband top lip (so if shirt is removed, pants top rim looks finished!)
      {
        y: 0.942,
        rx: (0.152 + 0.002) * 1.10,
        rz: (0.152 + 0.002) * 0.70,
        v: 1.0,
        ...this.torsoWeights(0.942),
      },
    ];
    builder.addLatheStrip({ rings: pelvisRings, radialSegments: 32, defaultMatIdx: 0 });

    // 2. Pants Left & Right trouser legs (y = 0.155 rolled cuff up to hip y = 0.845), mapped to lower half (v = 0.0..0.5)
    for (const [side, prefix] of [
      [1, 'Left'] as const,
      [-1, 'Right'] as const,
    ]) {
      const cx = side * 0.095;
      const hipB = this.bIdx(`${prefix}UpperLeg`);
      const kneeB = this.bIdx(`${prefix}LowerLeg`);
      const footB = this.bIdx(`${prefix}Foot`);

      const legHeights: Array<[number, number]> = [
        [0.041 + 0.002, 0.155], // rolled cuff inner bottom lip
        [0.041 + PAD + 0.005, 0.155], // outer rolled cuff edge
        [0.041 + PAD + 0.005, 0.178], // cuff top
        [0.042 + PAD, 0.182],
        [0.045 + PAD, 0.24],
        [0.049 + PAD, 0.34],
        [0.050 + PAD, 0.41],
        [0.051 + PAD, 0.45], // knee
        [0.052 + PAD, 0.49],
        [0.056 + PAD, 0.58],
        [0.061 + PAD, 0.68],
        [0.064 + PAD, 0.78],
        [0.062 + PAD, 0.825],
        [0.001, 0.845],
      ];

      const legRings = legHeights.map(([r, y]) => ({
        y,
        rx: r,
        rz: r,
        cx,
        v: ((y - 0.155) / 0.69) * 0.5,
        ...this.legWeights(y, hipB, kneeB, footB),
      }));

      builder.addLatheStrip({ rings: legRings, radialSegments: 20, defaultMatIdx: 0 });
    }

    return builder.build();
  }

  private buildLungiGeometry(): THREE.BufferGeometry {
    // Authentic single-tube wrapped Bangladeshi lungi: wraps BOTH legs as one smooth flared skirt
    const positions: number[] = [];
    const uvs: number[] = [];
    const skinIndices: number[] = [];
    const skinWeights: number[] = [];
    const indices: number[] = [];

    const hipsB = this.bIdx('Hips');
    const spineB = this.bIdx('Spine');
    const lHipB = this.bIdx('LeftUpperLeg');
    const lKneeB = this.bIdx('LeftLowerLeg');
    const rHipB = this.bIdx('RightUpperLeg');
    const rKneeB = this.bIdx('RightLowerLeg');

    // Rings from ankle hem inner lip (y = 0.168) up to folded waist rim (y = 0.946)
    const levels: Array<{ y: number; rx: number; rz: number; v: number; pleat: number }> = [
      { y: 0.168, rx: 0.162, rz: 0.106, v: 0.0, pleat: 0.015 }, // tucked inner hem lip
      { y: 0.168, rx: 0.184, rz: 0.126, v: 0.02, pleat: 0.032 }, // outer bottom hem
      { y: 0.24, rx: 0.186, rz: 0.128, v: 0.12, pleat: 0.034 },
      { y: 0.36, rx: 0.188, rz: 0.130, v: 0.27, pleat: 0.032 },
      { y: 0.48, rx: 0.190, rz: 0.132, v: 0.43, pleat: 0.028 }, // knee region
      { y: 0.62, rx: 0.192, rz: 0.132, v: 0.61, pleat: 0.022 },
      { y: 0.76, rx: 0.192, rz: 0.130, v: 0.78, pleat: 0.014 }, // hips
      { y: 0.86, rx: 0.186, rz: 0.122, v: 0.90, pleat: 0.008 },
      { y: 0.935, rx: 0.179, rz: 0.116, v: 0.98, pleat: 0.003 }, // folded waist edge
      { y: 0.946, rx: 0.168, rz: 0.108, v: 1.0, pleat: 0.0 }, // inward waist top rim
    ];

    const radialSegments = 40;
    const stride = radialSegments + 1;

    for (let j = 0; j < levels.length; j++) {
      const lv = levels[j];
      for (let i = 0; i <= radialSegments; i++) {
        const u = i / radialSegments;
        const theta = (u - 0.5) * Math.PI * 2;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        // Soft organic vertical drape pleats + subtle front-center overlap fold
        const drapeWave = 1.0 + Math.cos(theta * 5.0) * lv.pleat * 0.65;
        const frontOverlap =
          cosT > 0.45 && sinT > -0.15 && sinT < 0.35
            ? Math.sin(((sinT + 0.15) / 0.5) * Math.PI) * 0.014 * (1 - lv.v * 0.4)
            : 0;

        const x = sinT * lv.rx * drapeWave;
        const z = cosT * (lv.rz * drapeWave + frontOverlap);

        positions.push(x, lv.y, z);
        uvs.push(u, lv.v);

        // Blend weights cleanly so waist hugs hips/spine and skirt moves smoothly with both legs
        const lowerBlend = 1.0 - smoothstep(0.68, 0.88, lv.y); // 0 at waist, 1 below hips
        const kneeBlend = 1.0 - smoothstep(0.32, 0.58, lv.y); // 0 at thighs, 1 at shins/ankles

        if (lowerBlend <= 0.001) {
          const spW = smoothstep(0.84, 0.94, lv.y);
          skinIndices.push(hipsB, spineB, 0, 0);
          skinWeights.push(1 - spW, spW, 0, 0);
        } else {
          // Left side (x > 0) tracks left leg, right side (x < 0) tracks right leg, center shares 50/50
          const sideT = smoothstep(-0.08, 0.08, x); // 0 = right, 0.5 = center, 1 = left
          const wLeft = lowerBlend * sideT;
          const wRight = lowerBlend * (1 - sideT);
          const wHips = Math.max(0, 1 - lowerBlend);

          const bL = kneeBlend > 0.5 ? lKneeB : lHipB;
          const bR = kneeBlend > 0.5 ? rKneeB : rHipB;

          const sum = wHips + wLeft + wRight;
          skinIndices.push(hipsB, bL, bR, 0);
          skinWeights.push(wHips / sum, wLeft / sum, wRight / sum, 0);
        }
      }
    }

    for (let j = 0; j < levels.length - 1; j++) {
      for (let i = 0; i < radialSegments; i++) {
        const v00 = j * stride + i;
        const v01 = j * stride + (i + 1);
        const v10 = (j + 1) * stride + i;
        const v11 = (j + 1) * stride + (i + 1);
        indices.push(v00, v01, v11);
        indices.push(v00, v11, v10);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

  private buildBeltGeometry(): THREE.BufferGeometry {
    const builder = new SkinnedGeometryBuilder();
    const PAD = 0.014; // Sits cleanly outside pants (+0.010) and tucked shirt (+0.005)
    const r = 0.153;

    const beltRings = [
      { y: 0.906, rx: (r + 0.006) * 1.10, rz: (r + 0.006) * 0.70, v: 0, ...this.torsoWeights(0.906) },
      { y: 0.908, rx: (r + PAD) * 1.10, rz: (r + PAD) * 0.70, v: 0.1, ...this.torsoWeights(0.908) },
      { y: 0.940, rx: (r + PAD) * 1.10, rz: (r + PAD) * 0.70, v: 0.9, ...this.torsoWeights(0.94) },
      { y: 0.942, rx: (r + 0.006) * 1.10, rz: (r + 0.006) * 0.70, v: 1.0, ...this.torsoWeights(0.942) },
    ];
    builder.addLatheStrip({ rings: beltRings, radialSegments: 32, defaultMatIdx: 0 });

    // Metallic buckle centered at front waist (+Z)
    const buckleGeo = createExtrudedRoundedBox(0.05, 0.036, 0.014, 0.006, 0.003);
    builder.addStaticGeometryWeighted(buckleGeo, this.bIdx('Spine'), 1, [
      0,
      0.924,
      (r + PAD + 0.003) * 0.70,
    ]);
    buckleGeo.dispose();

    return builder.build();
  }

  private buildShirtGeometry(): THREE.BufferGeometry {
    const builder = new SkinnedGeometryBuilder();

    // 1. Shirt Torso (y = 0.915..1.348): tucked lower hem (+0.005) inside belt/pants, flaring smoothly (+0.015) above belt!
    const shirtTorsoHeights: Array<[number, number, number]> = [
      // [baseR, y, pad]
      [0.153, 0.918, 0.004], // tucked bottom edge inside pants (+0.010) & belt (+0.014)
      [0.152, 0.942, 0.005],
      [0.153, 0.955, 0.014], // smooth flare just above waistband/belt
      [0.154, 0.99, 0.015],
      [0.162, 1.05, 0.015],
      [0.170, 1.11, 0.015],
      [0.179, 1.18, 0.015],
      [0.184, 1.25, 0.015],
      [0.166, 1.305, 0.014],
      [0.084, 1.34, 0.011],
      [0.058, 1.346, 0.004], // collar lip returning cleanly to neck
    ];

    const torsoRings = shirtTorsoHeights.map(([r, y, pad]) => ({
      y,
      rx: (r + pad) * 1.10,
      rz: (r + pad) * 0.70,
      v: (y - 0.918) / (1.346 - 0.918),
      ...this.torsoWeights(y),
    }));
    builder.addLatheStrip({ rings: torsoRings, radialSegments: 32, defaultMatIdx: 0 });

    // 2. Shirt Sleeves (y = 0.845 cuff up to shoulder cap y = 1.335) at +0.009 clearance over base arms
    const SLEEVE_PAD = 0.009;
    for (const [side, prefix] of [
      [1, 'Left'] as const,
      [-1, 'Right'] as const,
    ]) {
      const cx = side * 0.205;
      const chestB = this.bIdx('Chest');
      const shB = this.bIdx(`${prefix}Shoulder`);
      const upB = this.bIdx(`${prefix}UpperArm`);
      const foB = this.bIdx(`${prefix}LowerArm`);
      const haB = this.bIdx(`${prefix}Hand`);

      const sleeveHeights: Array<[number, number]> = [
        [0.026 + 0.002, 0.845], // sleeve cuff inner lip
        [0.027 + SLEEVE_PAD, 0.845],
        [0.027 + SLEEVE_PAD, 0.865],
        [0.032 + SLEEVE_PAD, 0.94],
        [0.035 + SLEEVE_PAD, 1.01],
        [0.036 + SLEEVE_PAD, 1.045],
        [0.037 + SLEEVE_PAD, 1.08],
        [0.041 + SLEEVE_PAD, 1.18],
        [0.043 + SLEEVE_PAD, 1.26],
        [0.042 + SLEEVE_PAD, 1.29],
        [0.034 + SLEEVE_PAD, 1.32],
        [0.001, 1.34],
      ];

      const sleeveRings = sleeveHeights.map(([r, y]) => ({
        y,
        rx: r,
        rz: r,
        cx,
        // Map bottom of sleeve to lower hem accent band of shirtTexture for crisp ribbed cuffs!
        v: y <= 0.87 ? 0.03 : 0.45,
        ...this.armWeights(y, chestB, shB, upB, foB, haB),
      }));
      builder.addLatheStrip({ rings: sleeveRings, radialSegments: 16, defaultMatIdx: 0 });
    }

    return builder.build();
  }

  private buildHeadAndFace() {
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.145, 28, 24));
    headGeo.scale(0.96, 1.08, 0.94);
    const headMesh = this.addPart(this.head, headGeo, this.mats.skin, true, 1.032);
    headMesh.position.set(0, 0.145, 0);

    for (const side of [-1, 1]) {
      const earGeo = this.trackGeo(new THREE.SphereGeometry(0.032, 14, 12));
      earGeo.scale(0.55, 1.15, 0.72);
      const ear = this.addPart(this.head, earGeo, this.mats.skinShadow, true, 1.05);
      ear.position.set(side * 0.142, 0.135, -0.005);
    }

    const noseGeo = this.trackGeo(new THREE.CapsuleGeometry(0.014, 0.016, 6, 10));
    const nose = this.addPart(this.head, noseGeo, this.mats.skinShadow, false);
    nose.position.set(0, 0.135, 0.142);
    nose.rotation.x = -0.18;

    for (const side of [-1, 1]) {
      const cheekGeo = this.trackGeo(new THREE.PlaneGeometry(0.055, 0.042));
      const cheek = new THREE.Mesh(cheekGeo, this.mats.cheekMaterial);
      cheek.position.set(side * 0.078, 0.11, 0.12);
      cheek.rotation.y = side * 0.42;
      this.head.add(cheek);
    }

    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.016, 14, 12));
    eyeGeo.scale(0.95, 1.25, 0.65);

    const catchlightGeo = this.trackGeo(new THREE.SphereGeometry(0.005, 8, 8));
    const lidGeo = this.trackGeo(
      new THREE.SphereGeometry(0.0185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)
    );
    lidGeo.scale(1.0, 1.15, 0.72);

    const leftEye = this.addPart(this.head, eyeGeo, this.mats.darkFeature, false);
    leftEye.position.set(0.048, 0.155, 0.126);
    const leftHighlight = this.addPart(leftEye, catchlightGeo, this.mats.whiteFeature, false);
    leftHighlight.position.set(0.005, 0.006, 0.012);

    const rightEye = this.addPart(this.head, eyeGeo, this.mats.darkFeature, false);
    rightEye.position.set(-0.048, 0.155, 0.126);
    const rightHighlight = this.addPart(rightEye, catchlightGeo, this.mats.whiteFeature, false);
    rightHighlight.position.set(0.005, 0.006, 0.012);

    const leftEyeLid = this.addPart(this.head, lidGeo, this.mats.skin, false);
    leftEyeLid.position.set(0.048, 0.157, 0.126);
    leftEyeLid.rotation.x = -Math.PI * 0.45;

    const rightEyeLid = this.addPart(this.head, lidGeo, this.mats.skin, false);
    rightEyeLid.position.set(-0.048, 0.157, 0.126);
    rightEyeLid.rotation.x = -Math.PI * 0.45;

    const browGeo = this.trackGeo(createExtrudedRoundedBox(0.036, 0.01, 0.012, 0.004, 0.002));
    const leftBrow = this.addPart(this.head, browGeo, this.mats.hair, false);
    leftBrow.position.set(0.049, 0.188, 0.125);
    leftBrow.rotation.y = 0.2;

    const rightBrow = this.addPart(this.head, browGeo, this.mats.hair, false);
    rightBrow.position.set(-0.049, 0.188, 0.125);
    rightBrow.rotation.y = -0.2;

    const mouthAnchor = new THREE.Group();
    mouthAnchor.position.set(0, 0.092, 0.132);
    this.head.add(mouthAnchor);

    const mouthSmile = new THREE.Group();
    const smileShape = new THREE.Shape();
    smileShape.moveTo(-0.036, 0.004);
    smileShape.quadraticCurveTo(0, -0.004, 0.036, 0.004);
    smileShape.quadraticCurveTo(0.028, -0.026, 0, -0.028);
    smileShape.quadraticCurveTo(-0.028, -0.026, -0.036, 0.004);
    const smileGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(smileShape, { depth: 0.01, bevelEnabled: false, curveSegments: 12 })
    );
    const smileMesh = this.addPart(mouthSmile, smileGeo, this.mats.whiteFeature, false);
    smileMesh.position.set(0, 0.006, 0);
    mouthAnchor.add(mouthSmile);

    const mouthGrin = new THREE.Group();
    const grinCavityGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(smileShape, { depth: 0.01, bevelEnabled: false, curveSegments: 12 })
    );
    grinCavityGeo.scale(1.12, 1.35, 1);
    const grinCavity = this.addPart(mouthGrin, grinCavityGeo, this.mats.darkFeature, false);
    grinCavity.position.set(0, 0.008, 0);

    const teethGeo = this.trackGeo(createExtrudedRoundedBox(0.056, 0.011, 0.012, 0.003, 0.001));
    const teeth = this.addPart(mouthGrin, teethGeo, this.mats.whiteFeature, false);
    teeth.position.set(0, 0.008, 0.006);

    const tongueGeo = this.trackGeo(new THREE.SphereGeometry(0.014, 10, 8));
    tongueGeo.scale(1.2, 0.7, 0.6);
    const tongue = this.addPart(mouthGrin, tongueGeo, this.mats.tongue, false);
    tongue.position.set(0, -0.016, 0.007);
    mouthAnchor.add(mouthGrin);

    const surpGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.014, 16));
    surpGeo.rotateX(Math.PI / 2);
    surpGeo.scale(0.95, 1.25, 1);
    const mouthSurprised = this.addPart(mouthAnchor, surpGeo, this.mats.darkFeature, false);
    mouthSurprised.position.set(0, -0.002, 0.002);

    const sadShape = new THREE.Shape();
    sadShape.moveTo(-0.028, -0.014);
    sadShape.quadraticCurveTo(0, 0.012, 0.028, -0.014);
    sadShape.quadraticCurveTo(0, 0.002, -0.028, -0.014);
    const sadGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(sadShape, { depth: 0.01, bevelEnabled: false, curveSegments: 12 })
    );
    const mouthSad = this.addPart(mouthAnchor, sadGeo, this.mats.darkFeature, false);
    mouthSad.position.set(0, 0.0, 0.002);

    const whistleGeo = this.trackGeo(new THREE.TorusGeometry(0.009, 0.004, 8, 16));
    const mouthWhistle = this.addPart(mouthAnchor, whistleGeo, this.mats.darkFeature, false);
    mouthWhistle.position.set(0, -0.002, 0.006);

    const maskGroup = new THREE.Group();
    const maskGeo = this.trackGeo(createExtrudedRoundedBox(0.148, 0.095, 0.042, 0.024, 0.008));
    const maskMain = this.addPart(maskGroup, maskGeo, this.mats.whiteFeature, true, 1.035);
    maskMain.position.set(0, 0.095, 0.125);
    for (const side of [-1, 1]) {
      const loopGeo = this.trackGeo(new THREE.BoxGeometry(0.095, 0.007, 0.007));
      const loop = this.addPart(maskGroup, loopGeo, this.mats.whiteFeature, false);
      loop.position.set(side * 0.105, 0.11, 0.07);
      loop.rotation.y = side * 1.1;
      loop.rotation.z = side * 0.2;
    }
    this.head.add(maskGroup);

    // Delicate curved eyelashes (for Woman & Girl archetypes)
    const eyelashGroup = new THREE.Group();
    const lashGeo = this.trackGeo(new THREE.TorusGeometry(0.018, 0.0026, 6, 12, Math.PI * 0.72));
    for (const side of [-1, 1]) {
      const lash = this.addPart(eyelashGroup, lashGeo, this.mats.darkFeature, false);
      lash.position.set(side * 0.049, 0.163, 0.129);
      lash.rotation.set(0.18, side * 0.16, Math.PI * 0.14);
      const wingGeo = this.trackGeo(new THREE.BoxGeometry(0.011, 0.003, 0.004));
      const wing = this.addPart(eyelashGroup, wingGeo, this.mats.darkFeature, false);
      wing.position.set(side * 0.066, 0.167, 0.126);
      wing.rotation.z = side * 0.38;
    }
    this.head.add(eyelashGroup);

    // 8 Character Hairstyles
    this.hairGroups['curly-crop'] = this.buildHairCurlyCrop();
    this.hairGroups['neat-part'] = this.buildHairNeatPart();
    this.hairGroups['short-buzz'] = this.buildHairShortBuzz();
    this.hairGroups['long-wavy'] = this.buildHairLongWavy();
    this.hairGroups['boy-fringe'] = this.buildHairBoyFringe();
    this.hairGroups['girl-pigtails'] = this.buildHairGirlPigtails();
    this.hairGroups['elder-balding'] = this.buildHairElderBalding();
    this.hairGroups['npc-swept'] = this.buildHairNpcSwept();
    (Object.values(this.hairGroups) as THREE.Group[]).forEach((hg) => this.head.add(hg));

    // Facial Hair options
    this.facialHairGroups.goatee = this.buildFacialGoatee();
    this.facialHairGroups['elder-beard'] = this.buildFacialElderBeard();
    this.facialHairGroups.mustache = this.buildFacialMustache();
    this.head.add(this.facialHairGroups.goatee);
    this.head.add(this.facialHairGroups['elder-beard']);
    this.head.add(this.facialHairGroups.mustache);

    // Eyewear
    this.eyewearGroups.round = this.buildGlasses('round');
    this.eyewearGroups.square = this.buildGlasses('square');
    this.head.add(this.eyewearGroups.round);
    this.head.add(this.eyewearGroups.square);

    // Headwear options
    this.headwearGroups.beanie = this.buildBeanie();
    this.headwearGroups['hardhat-yellow'] = this.buildHardHat(this.mats.hardHatYellow, false);
    this.headwearGroups['hardhat-white'] = this.buildHardHat(this.mats.hardHatWhite, true);
    this.headwearGroups.cap = this.buildCommuterCap();
    (Object.values(this.headwearGroups) as THREE.Group[]).forEach((hw) => this.head.add(hw));

    return {
      leftEyeLid,
      rightEyeLid,
      leftBrow,
      rightBrow,
      mouthSmile,
      mouthGrin,
      mouthSurprised,
      mouthSad,
      mouthWhistle,
      maskGroup,
      mouthAnchor,
      eyelashGroup,
    };
  }

  private buildHairCurlyCrop(): THREE.Group {
    const group = new THREE.Group();
    const hairCapGeo = this.trackGeo(
      new THREE.SphereGeometry(0.148, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.62)
    );
    hairCapGeo.scale(0.98, 1.06, 0.98);
    const hairCap = this.addPart(group, hairCapGeo, this.mats.hair, true, 1.03);
    hairCap.position.set(0, 0.16, -0.014);
    hairCap.rotation.x = -0.26;

    const topPuffs = new THREE.Group();
    group.add(topPuffs);
    this.hairTopTuckGroups.push(topPuffs);

    const topCoords: Array<[number, number, number, number]> = [
      [0, 0.285, 0.045, 0.056],
      [-0.058, 0.278, 0.052, 0.05],
      [0.058, 0.278, 0.052, 0.05],
      [-0.105, 0.252, 0.032, 0.046],
      [0.105, 0.252, 0.032, 0.046],
      [0, 0.255, 0.095, 0.048],
      [-0.052, 0.245, 0.092, 0.044],
      [0.052, 0.245, 0.092, 0.044],
      [0, 0.305, -0.015, 0.06],
      [-0.065, 0.295, -0.018, 0.052],
      [0.065, 0.295, -0.018, 0.052],
      [-0.118, 0.235, -0.02, 0.046],
      [0.118, 0.235, -0.02, 0.046],
      [0, 0.28, -0.08, 0.058],
      [-0.062, 0.268, -0.078, 0.052],
      [0.062, 0.268, -0.078, 0.052],
    ];
    for (const [cx, cy, cz, cr] of topCoords) {
      const puffGeo = this.trackGeo(new THREE.IcosahedronGeometry(cr, 1));
      const puff = this.addPart(topPuffs, puffGeo, this.mats.hair, false);
      puff.position.set(cx, cy, cz);
    }

    const backCoords: Array<[number, number, number, number]> = [
      [0, 0.215, -0.115, 0.055],
      [-0.065, 0.205, -0.105, 0.048],
      [0.065, 0.205, -0.105, 0.048],
      [-0.115, 0.19, -0.065, 0.042],
      [0.115, 0.19, -0.065, 0.042],
      [0, 0.155, -0.122, 0.048],
      [-0.058, 0.152, -0.112, 0.042],
      [0.058, 0.152, -0.112, 0.042],
    ];
    for (const [cx, cy, cz, cr] of backCoords) {
      const puffGeo = this.trackGeo(new THREE.IcosahedronGeometry(cr, 1));
      const puff = this.addPart(group, puffGeo, this.mats.hair, false);
      puff.position.set(cx, cy, cz);
    }
    return group;
  }

  private buildHairNeatPart(): THREE.Group {
    const group = new THREE.Group();
    const capGeo = this.trackGeo(
      new THREE.SphereGeometry(0.146, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)
    );
    capGeo.scale(0.98, 1.07, 0.97);
    const cap = this.addPart(group, capGeo, this.mats.hair, true, 1.03);
    cap.position.set(0, 0.158, -0.014);
    cap.rotation.x = -0.25;

    const topWave = new THREE.Group();
    group.add(topWave);
    this.hairTopTuckGroups.push(topWave);
    const quiffGeo = this.trackGeo(new THREE.SphereGeometry(0.088, 16, 12));
    quiffGeo.scale(1.25, 0.58, 1.05);
    const quiff = this.addPart(topWave, quiffGeo, this.mats.hair, true, 1.035);
    quiff.position.set(-0.022, 0.252, 0.055);
    quiff.rotation.set(0.22, 0.18, 0.14);

    for (const side of [-1, 1]) {
      const sbGeo = this.trackGeo(createExtrudedRoundedBox(0.016, 0.065, 0.026, 0.006, 0.002));
      const sb = this.addPart(group, sbGeo, this.mats.hair, false);
      sb.position.set(side * 0.132, 0.16, 0.032);
    }
    return group;
  }

  private buildHairShortBuzz(): THREE.Group {
    const group = new THREE.Group();
    const capGeo = this.trackGeo(
      new THREE.SphereGeometry(0.144, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)
    );
    capGeo.scale(0.97, 1.05, 0.96);
    const cap = this.addPart(group, capGeo, this.mats.hair, true, 1.028);
    cap.position.set(0, 0.155, -0.012);
    cap.rotation.x = -0.24;

    const backGeo = this.trackGeo(new THREE.CylinderGeometry(0.125, 0.112, 0.09, 18, 1, false, Math.PI * 0.65, Math.PI * 0.7));
    const back = this.addPart(group, backGeo, this.mats.hair, false);
    back.position.set(0, 0.125, -0.022);
    return group;
  }

  private buildHairLongWavy(): THREE.Group {
    const group = new THREE.Group();
    const crownGeo = this.trackGeo(
      new THREE.SphereGeometry(0.151, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.64)
    );
    crownGeo.scale(0.99, 1.08, 0.99);
    const crown = this.addPart(group, crownGeo, this.mats.hair, true, 1.03);
    crown.position.set(0, 0.162, -0.012);
    crown.rotation.x = -0.22;

    // Side-swept bangs framing forehead
    for (const [side, rx, ry] of [
      [-1, 0.25, -0.22],
      [1, 0.28, 0.3],
    ] as const) {
      const bangGeo = this.trackGeo(new THREE.SphereGeometry(0.068, 14, 12));
      bangGeo.scale(1.18, 0.62, 0.85);
      const bang = this.addPart(group, bangGeo, this.mats.hair, false);
      bang.position.set(side * 0.062, 0.238, 0.088);
      bang.rotation.set(rx, ry, -side * 0.36);
    }

    // Flowing back hair sheet neatly clearing neck & upper back
    const backSheetGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.145, 0.162, 0.265, 20, 4, false, Math.PI * 0.56, Math.PI * 0.88)
    );
    const backSheet = this.addPart(group, backSheetGeo, this.mats.hair, true, 1.03);
    backSheet.position.set(0, 0.055, -0.032);
    backSheet.rotation.x = 0.09;

    // Soft shoulder curls framing sides of face
    for (const side of [-1, 1]) {
      const lockGeo = this.trackGeo(new THREE.CapsuleGeometry(0.036, 0.17, 6, 12));
      const lock = this.addPart(group, lockGeo, this.mats.hair, true, 1.04);
      lock.position.set(side * 0.132, 0.075, -0.035);
      lock.rotation.set(0.08, 0, side * -0.14);
    }
    return group;
  }

  private buildHairBoyFringe(): THREE.Group {
    const group = new THREE.Group();
    const capGeo = this.trackGeo(
      new THREE.SphereGeometry(0.147, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.64)
    );
    capGeo.scale(0.98, 1.07, 0.98);
    const cap = this.addPart(group, capGeo, this.mats.hair, true, 1.03);
    cap.position.set(0, 0.16, -0.012);
    cap.rotation.x = -0.25;

    const fringeGroup = new THREE.Group();
    group.add(fringeGroup);
    this.hairTopTuckGroups.push(fringeGroup);

    const spikes: Array<[number, number, number, number, number, number]> = [
      [0, 0.255, 0.105, 0.048, 0.35, 0.1],
      [-0.055, 0.242, 0.098, 0.042, 0.3, -0.3],
      [0.055, 0.244, 0.096, 0.044, 0.32, 0.25],
      [0.015, 0.305, 0.02, 0.052, -0.15, -0.2],
      [-0.045, 0.295, -0.02, 0.048, -0.2, 0.2],
    ];
    for (const [x, y, z, r, rx, rz] of spikes) {
      const tuftGeo = this.trackGeo(new THREE.ConeGeometry(r, r * 2.1, 10));
      const tuft = this.addPart(fringeGroup, tuftGeo, this.mats.hair, false);
      tuft.position.set(x, y, z);
      tuft.rotation.set(rx + 0.65, 0, rz);
    }
    return group;
  }

  private buildHairGirlPigtails(): THREE.Group {
    const group = new THREE.Group();
    const capGeo = this.trackGeo(
      new THREE.SphereGeometry(0.148, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.64)
    );
    capGeo.scale(0.99, 1.07, 0.99);
    const cap = this.addPart(group, capGeo, this.mats.hair, true, 1.03);
    cap.position.set(0, 0.16, -0.01);
    cap.rotation.x = -0.22;

    // Front rounded bangs
    for (const sx of [-0.048, 0, 0.048]) {
      const bangGeo = this.trackGeo(new THREE.SphereGeometry(0.05, 12, 10));
      bangGeo.scale(1.05, 0.68, 0.85);
      const bang = this.addPart(group, bangGeo, this.mats.hair, false);
      bang.position.set(sx, 0.238, 0.095);
    }

    // Twin cheerful side pigtails + colorful hair ties
    for (const side of [-1, 1]) {
      const tieGeo = this.trackGeo(new THREE.TorusGeometry(0.028, 0.009, 8, 16));
      const tie = this.addPart(group, tieGeo, this.mats.hairTie, false);
      tie.position.set(side * 0.148, 0.205, -0.022);
      tie.rotation.y = Math.PI / 2;

      const tailGeo = this.trackGeo(new THREE.CapsuleGeometry(0.042, 0.115, 6, 12));
      tailGeo.scale(0.95, 1.0, 0.95);
      const tail = this.addPart(group, tailGeo, this.mats.hair, true, 1.04);
      tail.position.set(side * 0.188, 0.145, -0.028);
      tail.rotation.z = side * 0.42;

      const tipGeo = this.trackGeo(new THREE.SphereGeometry(0.046, 12, 10));
      const tip = this.addPart(group, tipGeo, this.mats.hair, false);
      tip.position.set(side * 0.215, 0.075, -0.03);
    }
    return group;
  }

  private buildHairElderBalding(): THREE.Group {
    const group = new THREE.Group();
    // Classic horseshoe fringe around temples & back, keeping smooth bald crown!
    const ringCoords: Array<[number, number, number, number]> = [
      [-0.132, 0.175, 0.01, 0.034],
      [0.132, 0.175, 0.01, 0.034],
      [-0.135, 0.165, -0.04, 0.038],
      [0.135, 0.165, -0.04, 0.038],
      [-0.105, 0.16, -0.09, 0.042],
      [0.105, 0.16, -0.09, 0.042],
      [-0.055, 0.162, -0.118, 0.044],
      [0.055, 0.162, -0.118, 0.044],
      [0, 0.164, -0.125, 0.046],
      [0, 0.12, -0.122, 0.04],
      [-0.055, 0.118, -0.11, 0.036],
      [0.055, 0.118, -0.11, 0.036],
    ];
    for (const [x, y, z, r] of ringCoords) {
      const puffGeo = this.trackGeo(new THREE.SphereGeometry(r, 12, 10));
      const puff = this.addPart(group, puffGeo, this.mats.hair, true, 1.04);
      puff.position.set(x, y, z);
    }
    return group;
  }

  private buildHairNpcSwept(): THREE.Group {
    const group = new THREE.Group();
    const capGeo = this.trackGeo(
      new THREE.SphereGeometry(0.146, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)
    );
    capGeo.scale(0.98, 1.06, 0.98);
    const cap = this.addPart(group, capGeo, this.mats.hair, true, 1.03);
    cap.position.set(0, 0.158, -0.012);
    cap.rotation.x = -0.25;

    const waveGroup = new THREE.Group();
    group.add(waveGroup);
    this.hairTopTuckGroups.push(waveGroup);
    const sweepGeo = this.trackGeo(new THREE.SphereGeometry(0.082, 14, 12));
    sweepGeo.scale(1.32, 0.56, 1.02);
    const sweep = this.addPart(waveGroup, sweepGeo, this.mats.hair, true, 1.035);
    sweep.position.set(0.015, 0.25, 0.06);
    sweep.rotation.set(0.24, -0.16, -0.12);
    return group;
  }

  private buildFacialGoatee(): THREE.Group {
    const group = new THREE.Group();
    const chinGeo = this.trackGeo(createExtrudedRoundedBox(0.056, 0.044, 0.034, 0.016, 0.005));
    const chin = this.addPart(group, chinGeo, this.mats.hair, false);
    chin.position.set(0, 0.048, 0.122);
    chin.rotation.x = 0.28;

    for (const side of [-1, 1]) {
      const stacheGeo = this.trackGeo(new THREE.CapsuleGeometry(0.009, 0.022, 4, 8));
      const stache = this.addPart(group, stacheGeo, this.mats.hair, false);
      stache.position.set(side * 0.02, 0.104, 0.138);
      stache.rotation.z = side * 1.15;
    }
    return group;
  }

  private buildFacialElderBeard(): THREE.Group {
    const group = new THREE.Group();
    // Expressive walrus mustache below nose, cleanly above mouth!
    for (const side of [-1, 1]) {
      const stacheGeo = this.trackGeo(new THREE.CapsuleGeometry(0.015, 0.034, 6, 10));
      const stache = this.addPart(group, stacheGeo, this.mats.hair, true, 1.04);
      stache.position.set(side * 0.026, 0.108, 0.14);
      stache.rotation.set(0.15, side * -0.12, side * 1.24);
    }
    // Rounded warm beard hugging chin
    const beardGeo = this.trackGeo(new THREE.SphereGeometry(0.072, 16, 14));
    beardGeo.scale(1.02, 0.92, 0.78);
    const beard = this.addPart(group, beardGeo, this.mats.hair, true, 1.035);
    beard.position.set(0, 0.048, 0.105);
    return group;
  }

  private buildFacialMustache(): THREE.Group {
    const group = new THREE.Group();
    for (const side of [-1, 1]) {
      const stacheGeo = this.trackGeo(new THREE.CapsuleGeometry(0.012, 0.032, 6, 10));
      const stache = this.addPart(group, stacheGeo, this.mats.hair, true, 1.04);
      stache.position.set(side * 0.023, 0.108, 0.141);
      stache.rotation.set(0.14, side * -0.1, side * 1.3);
    }
    return group;
  }

  private buildGamchaScarf(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'Accessory_Gamcha';

    // Draped over left shoulder (+X), curving gently down front chest & upper back
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.088, 0.06, 0.128),
      new THREE.Vector3(0.095, 0.215, 0.108),
      new THREE.Vector3(0.096, 0.268, 0.005),
      new THREE.Vector3(0.092, 0.21, -0.098),
      new THREE.Vector3(0.084, 0.04, -0.118),
    ]);
    const tubeGeo = this.trackGeo(new THREE.TubeGeometry(curve, 18, 0.036, 8, false));
    tubeGeo.scale(1.12, 1.0, 0.56);
    this.addPart(group, tubeGeo, this.mats.gamcha, true, 1.04);

    // Subtle fringed ends resting cleanly over chest & back
    for (const [fz, fx] of [
      [0.072, 0.098],
      [-0.068, 0.094],
    ]) {
      const endGeo = this.trackGeo(new THREE.BoxGeometry(0.078, 0.026, 0.014));
      const endTrim = this.addPart(group, endGeo, this.mats.whiteFeature, false);
      endTrim.position.set(fx, 0.035, fz);
    }

    group.visible = false;
    return group;
  }

  private buildLungiWaistKnot(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'Accessory_Lungi_Fold';
    // Subtle flat-vector folded front wrap tuck (like real knotted cloth, not a belt!)
    const foldGeo = this.trackGeo(createExtrudedRoundedBox(0.088, 0.042, 0.026, 0.014, 0.004));
    const fold = this.addPart(group, foldGeo, this.mats.pants, true, 1.03);
    fold.position.set(0.022, 0.068, 0.118);
    fold.rotation.set(0.12, 0.1, -0.18);

    const flapGeo = this.trackGeo(createExtrudedRoundedBox(0.052, 0.095, 0.018, 0.012, 0.003));
    const flap = this.addPart(group, flapGeo, this.mats.pants, true, 1.035);
    flap.position.set(0.032, 0.024, 0.122);
    flap.rotation.set(0.08, 0.08, -0.1);

    group.visible = false;
    return group;
  }

  private buildBeanie(): THREE.Group {
    const beanieGroup = new THREE.Group();
    const beanieDomeGeo = this.trackGeo(
      new THREE.SphereGeometry(0.158, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56)
    );
    beanieDomeGeo.scale(0.98, 1.12, 0.98);
    const beanieDome = this.addPart(beanieGroup, beanieDomeGeo, this.mats.topAccent, true, 1.03);
    beanieDome.position.set(0, 0.195, -0.01);
    beanieDome.rotation.x = -0.2;

    const beanieCuffGeo = this.trackGeo(new THREE.TorusGeometry(0.152, 0.024, 10, 26));
    beanieCuffGeo.scale(0.98, 0.98, 1.15);
    const beanieCuff = this.addPart(beanieGroup, beanieCuffGeo, this.mats.topPrimary, false);
    beanieCuff.position.set(0, 0.215, -0.008);
    beanieCuff.rotation.x = Math.PI / 2 - 0.2;
    return beanieGroup;
  }

  private buildHardHat(slot: MaterialSlot, withGoggles: boolean): THREE.Group {
    const group = new THREE.Group();
    group.position.set(0, 0.205, -0.006);
    group.rotation.x = -0.14;

    // Protective shell dome
    const domeGeo = this.trackGeo(
      new THREE.SphereGeometry(0.164, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54)
    );
    domeGeo.scale(0.98, 0.96, 1.06);
    this.addPart(group, domeGeo, slot, true, 1.032);

    // Center structural crown ridge
    const ridgeGeo = this.trackGeo(createExtrudedRoundedBox(0.036, 0.055, 0.24, 0.012, 0.004));
    const ridge = this.addPart(group, ridgeGeo, slot, true, 1.04);
    ridge.position.set(0, 0.132, 0.004);

    // Lower rim band + front safety visor brim
    const rimGeo = this.trackGeo(new THREE.TorusGeometry(0.162, 0.014, 10, 28));
    rimGeo.scale(0.98, 1.06, 1.0);
    const rim = this.addPart(group, rimGeo, slot, false);
    rim.rotation.x = Math.PI / 2;

    const brimGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.162, 0.185, 0.012, 20, 1, false, -Math.PI * 0.36, Math.PI * 0.72)
    );
    const brim = this.addPart(group, brimGeo, slot, true, 1.035);
    brim.position.set(0, 0.004, 0.052);
    brim.rotation.x = 0.08;

    if (withGoggles) {
      // Clipped engineer safety goggles resting neatly above visor
      const strapGeo = this.trackGeo(new THREE.TorusGeometry(0.165, 0.008, 8, 28));
      const strap = this.addPart(group, strapGeo, this.mats.darkFeature, false);
      strap.position.set(0, 0.038, 0);
      strap.rotation.x = Math.PI / 2;

      const goggleFrameGeo = this.trackGeo(createExtrudedRoundedBox(0.138, 0.044, 0.026, 0.014, 0.004));
      const goggleFrame = this.addPart(group, goggleFrameGeo, this.mats.darkFeature, false);
      goggleFrame.position.set(0, 0.042, 0.168);

      const goggleLensGeo = this.trackGeo(createExtrudedRoundedBox(0.118, 0.03, 0.012, 0.01, 0.002));
      const goggleLens = new THREE.Mesh(goggleLensGeo, this.mats.lensMaterial);
      goggleLens.position.set(0, 0.042, 0.178);
      group.add(goggleLens);
    }
    return group;
  }

  private buildCommuterCap(): THREE.Group {
    const group = new THREE.Group();
    group.position.set(0, 0.208, -0.008);
    group.rotation.x = -0.15;

    const domeGeo = this.trackGeo(
      new THREE.SphereGeometry(0.154, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.54)
    );
    domeGeo.scale(0.98, 0.94, 1.02);
    this.addPart(group, domeGeo, this.mats.capAccent, true, 1.032);

    const btnGeo = this.trackGeo(new THREE.SphereGeometry(0.014, 10, 8));
    const btn = this.addPart(group, btnGeo, this.mats.topPrimary, false);
    btn.position.set(0, 0.146, 0);

    const billGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.152, 0.176, 0.01, 20, 1, false, -Math.PI * 0.34, Math.PI * 0.68)
    );
    const bill = this.addPart(group, billGeo, this.mats.topPrimary, true, 1.035);
    bill.position.set(0, 0.002, 0.068);
    bill.rotation.x = 0.06;
    return group;
  }

  private buildGlasses(style: 'round' | 'square'): THREE.Group {
    const group = new THREE.Group();
    group.position.set(0, 0.154, 0.145);

    const rimGeo =
      style === 'round'
        ? this.trackGeo(new THREE.TorusGeometry(0.029, 0.0042, 8, 24))
        : this.trackGeo(new THREE.TorusGeometry(0.028, 0.0042, 6, 4));

    const lensGeo =
      style === 'round'
        ? this.trackGeo(new THREE.CircleGeometry(0.027, 20))
        : this.trackGeo(new THREE.PlaneGeometry(0.038, 0.034));

    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeo, this.mats.frameMaterial);
      rim.position.set(side * 0.048, 0, 0);
      if (style === 'square') rim.rotation.z = Math.PI / 4;
      group.add(rim);

      const lens = new THREE.Mesh(lensGeo, this.mats.lensMaterial);
      lens.position.set(side * 0.048, 0, -0.001);
      group.add(lens);

      const armGeo = this.trackGeo(new THREE.BoxGeometry(0.005, 0.005, 0.125));
      const arm = new THREE.Mesh(armGeo, this.mats.frameMaterial);
      arm.position.set(side * 0.08, 0.003, -0.064);
      group.add(arm);
    }

    const bridgeGeo = this.trackGeo(new THREE.CylinderGeometry(0.0035, 0.0035, 0.036, 8));
    bridgeGeo.rotateZ(Math.PI / 2);
    const bridge = new THREE.Mesh(bridgeGeo, this.mats.frameMaterial);
    bridge.position.set(0, 0.004, 0);
    group.add(bridge);

    return group;
  }

  private buildWristWatch(): THREE.Group {
    const group = new THREE.Group();
    group.position.set(0, -0.214, 0);

    const strapGeo = this.trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 14));
    this.addPart(group, strapGeo, this.mats.darkFeature, false);

    const faceGeo = this.trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 14));
    faceGeo.rotateZ(Math.PI / 2);
    const bezel = new THREE.Mesh(faceGeo, this.mats.metalTrim);
    bezel.position.set(0.025, 0, 0.004);
    group.add(bezel);

    return group;
  }

  private buildShoeGroup(): THREE.Group {
    const shoeGroup = new THREE.Group();

    const soleGeo = this.trackGeo(createSneakerFootGeometry());
    const sole = this.addPart(shoeGroup, soleGeo, this.mats.shoeSole, true, 1.045);
    sole.position.set(0, -0.054, 0.026);

    const upperGeo = this.trackGeo(createExtrudedRoundedBox(0.084, 0.054, 0.184, 0.028, 0.008));
    const upper = this.addPart(shoeGroup, upperGeo, this.mats.shoeAccent, true, 1.04);
    upper.position.set(0, -0.036, 0.038);

    const toeGeo = this.trackGeo(new THREE.SphereGeometry(0.043, 16, 12));
    toeGeo.scale(0.98, 0.72, 1.32);
    const toe = this.addPart(shoeGroup, toeGeo, this.mats.shoeSole, false);
    toe.position.set(0, -0.041, 0.11);

    const tongueGeo = this.trackGeo(createExtrudedRoundedBox(0.048, 0.038, 0.022, 0.008, 0.003));
    const tongue = this.addPart(shoeGroup, tongueGeo, this.mats.shoeSole, false);
    tongue.position.set(0, -0.005, 0.048);
    tongue.rotation.x = -0.45;

    for (let i = 0; i < 2; i++) {
      const laceGeo = this.trackGeo(new THREE.BoxGeometry(0.044, 0.006, 0.008));
      const lace = this.addPart(shoeGroup, laceGeo, this.mats.whiteFeature, false);
      lace.position.set(0, -0.012 - i * 0.007, 0.072 + i * 0.018);
    }

    const heelGeo = this.trackGeo(createExtrudedRoundedBox(0.06, 0.038, 0.02, 0.01, 0.003));
    const heel = this.addPart(shoeGroup, heelGeo, this.mats.shoeSole, false);
    heel.position.set(0, -0.025, -0.055);

    return shoeGroup;
  }

  private buildStudioStool(): THREE.Group {
    const stool = new THREE.Group();
    const seatGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.21, 0.045, 24));
    const seat = this.addPart(stool, seatGeo, this.mats.darkFeature, true, 1.03);
    seat.position.set(0, 0.45, -0.04);

    const stemGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 0.42, 14));
    const stem = this.addPart(stool, stemGeo, this.mats.topAccent, false);
    stem.position.set(0, 0.225, -0.04);

    const baseGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.024, 24));
    const base = this.addPart(stool, baseGeo, this.mats.darkFeature, true, 1.03);
    base.position.set(0, 0.012, -0.04);
    return stool;
  }

  public applyWardrobe(cfg: WardrobeConfig): void {
    this.mats.applyWardrobe(cfg);

    // Apply character archetype proportions (keeps feet grounded at y = 0)
    const preset = CHARACTER_PRESETS.find((p) => p.id === cfg.characterId) ?? CHARACTER_PRESETS[0];
    this.root.scale.set(...preset.rootScale);
    this.head.scale.setScalar(preset.headScale);

    // Sync multi-material slots on SkinnedMeshes
    const isClay = cfg.shadingMode === 'clay';
    this.baseBodyMesh.material = isClay
      ? [this.mats.skin.clay, this.mats.swimShorts.clay]
      : [this.mats.skin.toon, this.mats.swimShorts.toon];
    this.beltMesh.material = isClay
      ? [this.mats.belt.clay, this.mats.metalTrim]
      : [this.mats.belt.toon, this.mats.metalTrim];

    // Independent removable layers!
    const wearLungi = cfg.showPants && cfg.outfitStyle === 'village-panjabi';
    const wearTrousers = cfg.showPants && cfg.outfitStyle !== 'village-panjabi';

    this.shirtMesh.visible = cfg.showShirt;
    this.shirtOutline.visible = cfg.showShirt && cfg.showOutline;
    this.hoodCollarGroup.visible = cfg.showShirt && cfg.outfitStyle === 'colorblock-hoodie';
    this.gamchaGroup.visible = cfg.showShirt && cfg.outfitStyle === 'village-panjabi';

    this.pantsMesh.visible = wearTrousers;
    this.pantsOutline.visible = wearTrousers && cfg.showOutline;

    this.lungiMesh.visible = wearLungi;
    this.lungiOutline.visible = wearLungi && cfg.showOutline;
    this.lungiKnotGroup.visible = wearLungi;

    this.beltMesh.visible = cfg.showBelt;
    this.beltOutline.visible = cfg.showBelt && cfg.showOutline;

    this.leftShoeGroup.visible = cfg.showShoes;
    this.rightShoeGroup.visible = cfg.showShoes;

    // Hairstyles, facial hair, eyelashes, eyewear & headwear
    (Object.keys(this.hairGroups) as HairStyleId[]).forEach((style) => {
      this.hairGroups[style].visible = cfg.hairStyle === style;
    });
    const hasHat = cfg.headwear !== 'none';
    for (const topGroup of this.hairTopTuckGroups) {
      topGroup.visible = !hasHat;
    }

    this.facialHairGroups.goatee.visible = cfg.facialHair === 'goatee';
    this.facialHairGroups['elder-beard'].visible = cfg.facialHair === 'elder-beard';
    this.facialHairGroups.mustache.visible = cfg.facialHair === 'mustache';
    this.eyelashGroup.visible = cfg.hasEyelashes;

    this.eyewearGroups.round.visible = cfg.eyewear === 'round';
    this.eyewearGroups.square.visible = cfg.eyewear === 'square';
    this.headwearGroups.beanie.visible = cfg.headwear === 'beanie';
    this.headwearGroups['hardhat-yellow'].visible = cfg.headwear === 'hardhat-yellow';
    this.headwearGroups['hardhat-white'].visible = cfg.headwear === 'hardhat-white';
    this.headwearGroups.cap.visible = cfg.headwear === 'cap';
    this.watchGroup.visible = cfg.hasWatch;

    for (const obj of this.outlineObjects) {
      if (obj === this.shirtOutline) obj.visible = cfg.showShirt && cfg.showOutline;
      else if (obj === this.pantsOutline) obj.visible = wearTrousers && cfg.showOutline;
      else if (obj === this.lungiOutline) obj.visible = wearLungi && cfg.showOutline;
      else if (obj === this.beltOutline) obj.visible = cfg.showBelt && cfg.showOutline;
      else obj.visible = cfg.showOutline;
    }
  }

  public setExpression(expr: ExpressionId): void {
    this.currentExpression = expr;
    this.mouthSmile.visible = expr === 'smile';
    this.mouthGrin.visible = expr === 'grin';
    this.mouthSurprised.visible = expr === 'surprised';
    this.mouthSad.visible = expr === 'sad';
    this.mouthWhistle.visible = expr === 'whistle';
    this.maskGroup.visible = expr === 'masked';

    if (expr === 'sad') {
      this.leftBrow.position.y = 0.184;
      this.rightBrow.position.y = 0.184;
      this.leftBrow.rotation.z = -0.26;
      this.rightBrow.rotation.z = 0.26;
    } else if (expr === 'surprised') {
      this.leftBrow.position.y = 0.198;
      this.rightBrow.position.y = 0.198;
      this.leftBrow.rotation.z = 0.1;
      this.rightBrow.rotation.z = -0.1;
    } else if (expr === 'grin') {
      this.leftBrow.position.y = 0.194;
      this.rightBrow.position.y = 0.194;
      this.leftBrow.rotation.z = 0.08;
      this.rightBrow.rotation.z = -0.08;
    } else {
      this.leftBrow.position.y = 0.188;
      this.rightBrow.position.y = 0.188;
      this.leftBrow.rotation.z = 0.04;
      this.rightBrow.rotation.z = -0.04;
    }
  }

  public setHandGestures(left: HandGestureId, right: HandGestureId): void {
    this.leftHandRig.targetCurl = [...HAND_POSE_TARGETS[left]];
    this.rightHandRig.targetCurl = [...HAND_POSE_TARGETS[right]];
  }

  public setStoolVisible(visible: boolean): void {
    this.studioStool.visible = visible;
  }

  public updateProcedural(elapsedSec: number, dt: number, isTalking: boolean): void {
    const cycle = elapsedSec % 3.2;
    if (cycle > 3.04) {
      const p = (cycle - 3.04) / 0.16;
      this.blinkAmount = Math.sin(p * Math.PI);
    } else {
      this.blinkAmount = 0;
    }

    const lidRot = -Math.PI * 0.45 + this.blinkAmount * Math.PI * 0.46;
    this.leftEyeLid.rotation.x = lidRot;
    this.rightEyeLid.rotation.x = lidRot;

    if (isTalking && this.currentExpression !== 'masked') {
      const talkWave =
        Math.abs(Math.sin(elapsedSec * 11.5)) * 0.65 +
        Math.abs(Math.sin(elapsedSec * 18.2)) * 0.35;
      if (this.currentExpression === 'smile') {
        this.mouthSmile.visible = talkWave < 0.35;
        this.mouthGrin.visible = talkWave >= 0.35;
      }
      this.mouthAnchor.scale.set(1, 0.72 + talkWave * 0.55, 1);
    } else {
      this.setExpression(this.currentExpression);
      this.mouthAnchor.scale.set(1, 1, 1);
    }

    const dampFactor = 1 - Math.exp(-14 * Math.max(dt, 0.016));
    this.applyFingerBoneDamp(this.leftHandRig, dampFactor);
    this.applyFingerBoneDamp(this.rightHandRig, dampFactor);
  }

  public snapHandGestures(): void {
    this.applyFingerBoneDamp(this.leftHandRig, 1);
    this.applyFingerBoneDamp(this.rightHandRig, 1);
  }

  private applyFingerBoneDamp(hand: HandBoneRig, alpha: number): void {
    const chains = [hand.thumb, hand.index, hand.middle, hand.ring, hand.pinky];
    const side = hand.side;
    for (let i = 0; i < 5; i++) {
      hand.currentCurl[i] += (hand.targetCurl[i] - hand.currentCurl[i]) * alpha;
      const c = hand.currentCurl[i];
      const chain = chains[i];
      if (i === 0) {
        chain.proximal.rotation.z = -side * (0.2 + c * 0.78);
        chain.distal.rotation.z = -side * c * 0.72;
      } else {
        chain.proximal.rotation.z = -side * c;
        if (chain.intermediate) chain.intermediate.rotation.z = -side * c * 0.85;
        chain.distal.rotation.z = -side * c * 0.65;
      }
    }
  }

  public dispose(): void {
    this.skeleton.dispose();
    for (const g of this.geometriesToDispose) {
      g.dispose();
    }
  }
}
