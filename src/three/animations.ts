import * as THREE from 'three';
import type { AnimationClipId } from '../types/studio';

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();

function qTrack(
  nodeName: string,
  times: number[],
  eulers: Array<[number, number, number]>,
  interpolation: THREE.InterpolationModes = THREE.InterpolateSmooth
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  for (const [rx, ry, rz] of eulers) {
    _euler.set(rx, ry, rz, 'XYZ');
    _quat.setFromEuler(_euler);
    values.push(_quat.x, _quat.y, _quat.z, _quat.w);
  }
  const track = new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
  track.setInterpolation(interpolation);
  return track;
}

function vTrack(
  nodeName: string,
  times: number[],
  positions: Array<[number, number, number]>,
  interpolation: THREE.InterpolationModes = THREE.InterpolateSmooth
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) {
    values.push(x, y, z);
  }
  const track = new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
  track.setInterpolation(interpolation);
  return track;
}

function neutralRestTracks(times: number[]): THREE.KeyframeTrack[] {
  const zeroEulers = times.map((): [number, number, number] => [0, 0, 0]);
  const hipsPos = times.map((): [number, number, number] => [0, 0.86, 0]);
  const rootPos = times.map((): [number, number, number] => [0, 0, 0]);
  return [
    vTrack('root', times, rootPos, THREE.InterpolateLinear),
    qTrack('root', times, zeroEulers, THREE.InterpolateLinear),
    vTrack('Hips', times, hipsPos),
    qTrack('Hips', times, zeroEulers),
    qTrack('Spine', times, zeroEulers),
    qTrack('Chest', times, zeroEulers),
    qTrack('Neck', times, zeroEulers),
    qTrack('Head', times, zeroEulers),
    qTrack('LeftShoulder', times, zeroEulers),
    qTrack('LeftUpperArm', times, zeroEulers),
    qTrack('LeftLowerArm', times, zeroEulers),
    qTrack('LeftHand', times, zeroEulers),
    qTrack('RightShoulder', times, zeroEulers),
    qTrack('RightUpperArm', times, zeroEulers),
    qTrack('RightLowerArm', times, zeroEulers),
    qTrack('RightHand', times, zeroEulers),
    qTrack('LeftUpperLeg', times, zeroEulers),
    qTrack('LeftLowerLeg', times, zeroEulers),
    qTrack('LeftFoot', times, zeroEulers),
    qTrack('LeftToes', times, zeroEulers),
    qTrack('RightUpperLeg', times, zeroEulers),
    qTrack('RightLowerLeg', times, zeroEulers),
    qTrack('RightFoot', times, zeroEulers),
    qTrack('RightToes', times, zeroEulers),
  ];
}

function mergeClipTracks(
  name: AnimationClipId,
  duration: number,
  overrides: THREE.KeyframeTrack[]
): THREE.AnimationClip {
  const base = neutralRestTracks([0, duration]);
  const map = new Map<string, THREE.KeyframeTrack>();
  for (const t of base) map.set(t.name, t);
  for (const t of overrides) map.set(t.name, t);
  return new THREE.AnimationClip(name, duration, Array.from(map.values()));
}

export function createCharacterAnimationClips(): Record<AnimationClipId, THREE.AnimationClip> {
  // 1. IDLE BREATHE (3.0s)
  const idleT = [0, 0.75, 1.5, 2.25, 3.0];
  const idle = mergeClipTracks('idle', 3.0, [
    vTrack('Hips', idleT, [
      [0, 0.86, 0],
      [0.008, 0.856, 0],
      [0, 0.862, 0],
      [-0.008, 0.856, 0],
      [0, 0.86, 0],
    ]),
    qTrack('Spine', idleT, [
      [0.02, 0, 0],
      [0.04, 0.02, -0.02],
      [0.01, 0, 0],
      [0.04, -0.02, 0.02],
      [0.02, 0, 0],
    ]),
    qTrack('Chest', idleT, [
      [-0.02, 0, 0],
      [-0.04, -0.02, 0.015],
      [0.01, 0, 0],
      [-0.04, 0.02, -0.015],
      [-0.02, 0, 0],
    ]),
    qTrack('Head', idleT, [
      [0.01, 0.02, 0],
      [0.03, 0.05, 0.02],
      [-0.01, 0, 0],
      [0.02, -0.05, -0.02],
      [0.01, 0.02, 0],
    ]),
    qTrack('LeftUpperArm', idleT, [
      [0.04, 0, 0.12],
      [0.06, 0, 0.14],
      [0.02, 0, 0.11],
      [0.05, 0, 0.13],
      [0.04, 0, 0.12],
    ]),
    qTrack('LeftLowerArm', idleT, [
      [-0.18, 0, 0],
      [-0.22, 0, 0],
      [-0.16, 0, 0],
      [-0.21, 0, 0],
      [-0.18, 0, 0],
    ]),
    qTrack('RightUpperArm', idleT, [
      [0.04, 0, -0.12],
      [0.05, 0, -0.13],
      [0.02, 0, -0.11],
      [0.06, 0, -0.14],
      [0.04, 0, -0.12],
    ]),
    qTrack('RightLowerArm', idleT, [
      [-0.18, 0, 0],
      [-0.21, 0, 0],
      [-0.16, 0, 0],
      [-0.22, 0, 0],
      [-0.18, 0, 0],
    ]),
  ]);

  // 2. WALK CYCLE (1.0s)
  const wT = [0, 0.25, 0.5, 0.75, 1.0];
  const walk = mergeClipTracks('walk', 1.0, [
    vTrack('Hips', wT, [
      [0, 0.84, 0],
      [0, 0.885, 0],
      [0, 0.84, 0],
      [0, 0.885, 0],
      [0, 0.84, 0],
    ]),
    qTrack('Hips', wT, [
      [0.02, 0.08, -0.03],
      [0.02, 0, 0.03],
      [0.02, -0.08, 0.03],
      [0.02, 0, -0.03],
      [0.02, 0.08, -0.03],
    ]),
    qTrack('Chest', wT, [
      [0.05, -0.1, 0.02],
      [0.04, 0, 0],
      [0.05, 0.1, -0.02],
      [0.04, 0, 0],
      [0.05, -0.1, 0.02],
    ]),
    qTrack('Head', wT, [
      [-0.03, 0.04, 0],
      [-0.02, 0, 0],
      [-0.03, -0.04, 0],
      [-0.02, 0, 0],
      [-0.03, 0.04, 0],
    ]),
    qTrack('LeftUpperLeg', wT, [
      [-0.52, 0, 0],
      [0.02, 0, 0],
      [0.45, 0, 0],
      [-0.25, 0, 0],
      [-0.52, 0, 0],
    ]),
    qTrack('LeftLowerLeg', wT, [
      [0.12, 0, 0],
      [0.1, 0, 0],
      [0.42, 0, 0],
      [0.85, 0, 0],
      [0.12, 0, 0],
    ]),
    qTrack('LeftFoot', wT, [
      [-0.18, 0, 0],
      [0.0, 0, 0],
      [0.32, 0, 0],
      [-0.1, 0, 0],
      [-0.18, 0, 0],
    ]),
    qTrack('RightUpperLeg', wT, [
      [0.45, 0, 0],
      [-0.25, 0, 0],
      [-0.52, 0, 0],
      [0.02, 0, 0],
      [0.45, 0, 0],
    ]),
    qTrack('RightLowerLeg', wT, [
      [0.42, 0, 0],
      [0.85, 0, 0],
      [0.12, 0, 0],
      [0.1, 0, 0],
      [0.42, 0, 0],
    ]),
    qTrack('RightFoot', wT, [
      [0.32, 0, 0],
      [-0.1, 0, 0],
      [-0.18, 0, 0],
      [0.0, 0, 0],
      [0.32, 0, 0],
    ]),
    qTrack('LeftUpperArm', wT, [
      [0.46, 0, 0.1],
      [0.02, 0, 0.1],
      [-0.48, 0, 0.1],
      [0.02, 0, 0.1],
      [0.46, 0, 0.1],
    ]),
    qTrack('LeftLowerArm', wT, [
      [-0.22, 0, 0],
      [-0.36, 0, 0],
      [-0.56, 0, 0],
      [-0.34, 0, 0],
      [-0.22, 0, 0],
    ]),
    qTrack('RightUpperArm', wT, [
      [-0.48, 0, -0.1],
      [0.02, 0, -0.1],
      [0.46, 0, -0.1],
      [0.02, 0, -0.1],
      [-0.48, 0, -0.1],
    ]),
    qTrack('RightLowerArm', wT, [
      [-0.56, 0, 0],
      [-0.34, 0, 0],
      [-0.22, 0, 0],
      [-0.36, 0, 0],
      [-0.56, 0, 0],
    ]),
  ]);

  // 3. RUN JOG (0.65s)
  const rT = [0, 0.1625, 0.325, 0.4875, 0.65];
  const run = mergeClipTracks('run', 0.65, [
    vTrack('Hips', rT, [
      [0, 0.80, 0],
      [0, 0.90, 0],
      [0, 0.80, 0],
      [0, 0.90, 0],
      [0, 0.80, 0],
    ]),
    qTrack('Hips', rT, [
      [0.14, 0.12, 0],
      [0.12, 0, 0],
      [0.14, -0.12, 0],
      [0.12, 0, 0],
      [0.14, 0.12, 0],
    ]),
    qTrack('Chest', rT, [
      [0.16, -0.18, 0],
      [0.14, 0, 0],
      [0.16, 0.18, 0],
      [0.14, 0, 0],
      [0.16, -0.18, 0],
    ]),
    qTrack('Head', rT, [
      [-0.18, 0.05, 0],
      [-0.16, 0, 0],
      [-0.18, -0.05, 0],
      [-0.16, 0, 0],
      [-0.18, 0.05, 0],
    ]),
    qTrack('LeftUpperLeg', rT, [
      [-0.92, 0, 0],
      [-0.1, 0, 0],
      [0.72, 0, 0],
      [-0.45, 0, 0],
      [-0.92, 0, 0],
    ]),
    qTrack('LeftLowerLeg', rT, [
      [0.35, 0, 0],
      [0.2, 0, 0],
      [0.95, 0, 0],
      [1.35, 0, 0],
      [0.35, 0, 0],
    ]),
    qTrack('RightUpperLeg', rT, [
      [0.72, 0, 0],
      [-0.45, 0, 0],
      [-0.92, 0, 0],
      [-0.1, 0, 0],
      [0.72, 0, 0],
    ]),
    qTrack('RightLowerLeg', rT, [
      [0.95, 0, 0],
      [1.35, 0, 0],
      [0.35, 0, 0],
      [0.2, 0, 0],
      [0.95, 0, 0],
    ]),
    qTrack('LeftUpperArm', rT, [
      [0.72, 0, 0.14],
      [0.0, 0, 0.14],
      [-0.75, 0, 0.14],
      [0.0, 0, 0.14],
      [0.72, 0, 0.14],
    ]),
    qTrack('LeftLowerArm', rT, [
      [-1.35, 0, 0],
      [-1.45, 0, 0],
      [-1.55, 0, 0],
      [-1.45, 0, 0],
      [-1.35, 0, 0],
    ]),
    qTrack('RightUpperArm', rT, [
      [-0.75, 0, -0.14],
      [0.0, 0, -0.14],
      [0.72, 0, -0.14],
      [0.0, 0, -0.14],
      [-0.75, 0, -0.14],
    ]),
    qTrack('RightLowerArm', rT, [
      [-1.55, 0, 0],
      [-1.45, 0, 0],
      [-1.35, 0, 0],
      [-1.45, 0, 0],
      [-1.55, 0, 0],
    ]),
  ]);

  // 4. DEEP SQUAT (2.2s — stress-tests full knee/hip/waist layering without clipping)
  const sqT = [0, 0.55, 1.1, 1.65, 2.2];
  const squat = mergeClipTracks('squat', 2.2, [
    vTrack('Hips', sqT, [
      [0, 0.86, 0],
      [0, 0.65, -0.04],
      [0, 0.465, -0.08],
      [0, 0.65, -0.04],
      [0, 0.86, 0],
    ]),
    qTrack('Spine', sqT, [
      [0.02, 0, 0],
      [0.14, 0, 0],
      [0.24, 0, 0],
      [0.14, 0, 0],
      [0.02, 0, 0],
    ]),
    qTrack('Chest', sqT, [
      [0, 0, 0],
      [0.08, 0, 0],
      [0.12, 0, 0],
      [0.08, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('Head', sqT, [
      [0, 0, 0],
      [-0.16, 0, 0],
      [-0.28, 0, 0],
      [-0.16, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('LeftUpperLeg', sqT, [
      [0, 0.04, 0.04],
      [-0.78, 0.08, 0.14],
      [-1.32, 0.12, 0.18],
      [-0.78, 0.08, 0.14],
      [0, 0.04, 0.04],
    ]),
    qTrack('LeftLowerLeg', sqT, [
      [0, 0, 0],
      [1.35, 0, 0],
      [2.15, 0, 0],
      [1.35, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('LeftFoot', sqT, [
      [0, 0, 0],
      [-0.57, 0, 0],
      [-0.83, 0, 0],
      [-0.57, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('RightUpperLeg', sqT, [
      [0, -0.04, -0.04],
      [-0.78, -0.08, -0.14],
      [-1.32, -0.12, -0.18],
      [-0.78, -0.08, -0.14],
      [0, -0.04, -0.04],
    ]),
    qTrack('RightLowerLeg', sqT, [
      [0, 0, 0],
      [1.35, 0, 0],
      [2.15, 0, 0],
      [1.35, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('RightFoot', sqT, [
      [0, 0, 0],
      [-0.57, 0, 0],
      [-0.83, 0, 0],
      [-0.57, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('LeftUpperArm', sqT, [
      [0.04, 0, 0.12],
      [-0.65, 0, 0.08],
      [-1.22, 0, 0.06],
      [-0.65, 0, 0.08],
      [0.04, 0, 0.12],
    ]),
    qTrack('LeftLowerArm', sqT, [
      [-0.18, 0, 0],
      [-0.22, 0, 0],
      [-0.25, 0, 0],
      [-0.22, 0, 0],
      [-0.18, 0, 0],
    ]),
    qTrack('RightUpperArm', sqT, [
      [0.04, 0, -0.12],
      [-0.65, 0, -0.08],
      [-1.22, 0, -0.06],
      [-0.65, 0, -0.08],
      [0.04, 0, -0.12],
    ]),
    qTrack('RightLowerArm', sqT, [
      [-0.18, 0, 0],
      [-0.22, 0, 0],
      [-0.25, 0, 0],
      [-0.22, 0, 0],
      [-0.18, 0, 0],
    ]),
  ]);

  // 5. CLIMB LADDER (1.6s — alternating high knee drive & overhead rung pull)
  const clT = [0, 0.4, 0.8, 1.2, 1.6];
  const climb = mergeClipTracks('climb', 1.6, [
    vTrack('Hips', clT, [
      [0, 0.84, 0],
      [0, 0.90, 0],
      [0, 0.84, 0],
      [0, 0.90, 0],
      [0, 0.84, 0],
    ]),
    qTrack('Hips', clT, [
      [0.06, -0.08, 0],
      [0.04, 0, 0.03],
      [0.06, 0.08, 0],
      [0.04, 0, -0.03],
      [0.06, -0.08, 0],
    ]),
    qTrack('Chest', clT, [
      [0.05, 0.1, -0.03],
      [0.05, 0, 0],
      [0.05, -0.1, 0.03],
      [0.05, 0, 0],
      [0.05, 0.1, -0.03],
    ]),
    qTrack('Head', clT, [
      [-0.22, 0.04, 0],
      [-0.24, 0, 0],
      [-0.22, -0.04, 0],
      [-0.24, 0, 0],
      [-0.22, 0.04, 0],
    ]),
    qTrack('LeftShoulder', clT, [
      [0, 0, 0.18],
      [0, 0, 0.08],
      [0, 0, -0.04],
      [0, 0, 0.08],
      [0, 0, 0.18],
    ]),
    qTrack('LeftUpperArm', clT, [
      [-2.35, 0, 0.18],
      [-1.55, 0, 0.12],
      [-0.55, 0, 0.1],
      [-1.45, 0, 0.15],
      [-2.35, 0, 0.18],
    ]),
    qTrack('LeftLowerArm', clT, [
      [-0.45, 0, 0],
      [-1.05, 0, 0],
      [-1.35, 0, 0],
      [-0.85, 0, 0],
      [-0.45, 0, 0],
    ]),
    qTrack('RightShoulder', clT, [
      [0, 0, 0.04],
      [0, 0, -0.08],
      [0, 0, -0.18],
      [0, 0, -0.08],
      [0, 0, 0.04],
    ]),
    qTrack('RightUpperArm', clT, [
      [-0.55, 0, -0.1],
      [-1.45, 0, -0.15],
      [-2.35, 0, -0.18],
      [-1.55, 0, -0.12],
      [-0.55, 0, -0.1],
    ]),
    qTrack('RightLowerArm', clT, [
      [-1.35, 0, 0],
      [-0.85, 0, 0],
      [-0.45, 0, 0],
      [-1.05, 0, 0],
      [-1.35, 0, 0],
    ]),
    qTrack('LeftUpperLeg', clT, [
      [-0.12, 0, 0],
      [-0.75, 0, 0],
      [-1.22, 0, 0.08],
      [-0.62, 0, 0],
      [-0.12, 0, 0],
    ]),
    qTrack('LeftLowerLeg', clT, [
      [0.14, 0, 0],
      [1.05, 0, 0],
      [1.42, 0, 0],
      [0.75, 0, 0],
      [0.14, 0, 0],
    ]),
    qTrack('RightUpperLeg', clT, [
      [-1.22, 0, -0.08],
      [-0.62, 0, 0],
      [-0.12, 0, 0],
      [-0.75, 0, 0],
      [-1.22, 0, -0.08],
    ]),
    qTrack('RightLowerLeg', clT, [
      [1.42, 0, 0],
      [0.75, 0, 0],
      [0.14, 0, 0],
      [1.05, 0, 0],
      [1.42, 0, 0],
    ]),
  ]);

  // 6. FREESTYLE SWIM (1.8s — horizontal body pitch, alternating arm crawl & toe-pointed flutter kick)
  const swT = [0, 0.45, 0.9, 1.35, 1.8];
  const swim = mergeClipTracks('swim', 1.8, [
    vTrack('Hips', swT, [
      [0, 0.95, 0],
      [0, 0.96, 0],
      [0, 0.95, 0],
      [0, 0.96, 0],
      [0, 0.95, 0],
    ]),
    qTrack('Hips', swT, [
      [1.46, 0, -0.18],
      [1.46, 0, 0],
      [1.46, 0, 0.18],
      [1.46, 0, 0],
      [1.46, 0, -0.18],
    ]),
    qTrack('Chest', swT, [
      [0.08, 0, -0.22],
      [0.08, 0, 0],
      [0.08, 0, 0.22],
      [0.08, 0, 0],
      [0.08, 0, -0.22],
    ]),
    qTrack('Head', swT, [
      [-1.15, 0.0, 0.0],
      [-1.08, -0.32, 0.15],
      [-1.15, 0.0, 0.0],
      [-1.08, 0.32, -0.15],
      [-1.15, 0.0, 0.0],
    ]),
    // Freestyle arm cycle
    qTrack('LeftUpperArm', swT, [
      [-2.85, 0, 0.22],
      [-1.45, 0, 0.32],
      [-0.25, 0, 0.22],
      [-1.65, 0, 0.55],
      [-2.85, 0, 0.22],
    ]),
    qTrack('LeftLowerArm', swT, [
      [-0.18, 0, 0],
      [-0.85, 0, 0],
      [-0.25, 0, 0],
      [-1.15, 0, 0],
      [-0.18, 0, 0],
    ]),
    qTrack('RightUpperArm', swT, [
      [-0.25, 0, -0.22],
      [-1.65, 0, -0.55],
      [-2.85, 0, -0.22],
      [-1.45, 0, -0.32],
      [-0.25, 0, -0.22],
    ]),
    qTrack('RightLowerArm', swT, [
      [-0.25, 0, 0],
      [-1.15, 0, 0],
      [-0.18, 0, 0],
      [-0.85, 0, 0],
      [-0.25, 0, 0],
    ]),
    // Flutter kick + pointed feet & toes
    qTrack('LeftUpperLeg', swT, [
      [-0.22, 0, 0],
      [0.24, 0, 0],
      [-0.22, 0, 0],
      [0.24, 0, 0],
      [-0.22, 0, 0],
    ]),
    qTrack('LeftLowerLeg', swT, [
      [0.28, 0, 0],
      [0.08, 0, 0],
      [0.28, 0, 0],
      [0.08, 0, 0],
      [0.28, 0, 0],
    ]),
    qTrack('LeftFoot', swT, [
      [0.62, 0, 0],
      [0.58, 0, 0],
      [0.62, 0, 0],
      [0.58, 0, 0],
      [0.62, 0, 0],
    ]),
    qTrack('LeftToes', swT, [
      [0.35, 0, 0],
      [0.35, 0, 0],
      [0.35, 0, 0],
      [0.35, 0, 0],
      [0.35, 0, 0],
    ]),
    qTrack('RightUpperLeg', swT, [
      [0.24, 0, 0],
      [-0.22, 0, 0],
      [0.24, 0, 0],
      [-0.22, 0, 0],
      [0.24, 0, 0],
    ]),
    qTrack('RightLowerLeg', swT, [
      [0.08, 0, 0],
      [0.28, 0, 0],
      [0.08, 0, 0],
      [0.28, 0, 0],
      [0.08, 0, 0],
    ]),
    qTrack('RightFoot', swT, [
      [0.58, 0, 0],
      [0.62, 0, 0],
      [0.58, 0, 0],
      [0.62, 0, 0],
      [0.58, 0, 0],
    ]),
    qTrack('RightToes', swT, [
      [0.35, 0, 0],
      [0.35, 0, 0],
      [0.35, 0, 0],
      [0.35, 0, 0],
      [0.35, 0, 0],
    ]),
  ]);

  // 7. WAVE GREET (2.4s)
  const wavT = [0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.4];
  const wave = mergeClipTracks('wave', 2.4, [
    vTrack('Hips', wavT, [
      [0, 0.86, 0],
      [0.015, 0.865, 0],
      [0.02, 0.868, 0],
      [0.01, 0.862, 0],
      [0.02, 0.868, 0],
      [0.015, 0.865, 0],
      [0, 0.86, 0],
    ]),
    qTrack('Chest', wavT, [
      [0, 0.04, 0],
      [-0.03, 0.08, 0.05],
      [-0.04, 0.06, 0.08],
      [-0.03, 0.08, 0.04],
      [-0.04, 0.06, 0.08],
      [-0.03, 0.08, 0.05],
      [0, 0.04, 0],
    ]),
    qTrack('Head', wavT, [
      [0, 0, 0],
      [-0.04, -0.08, -0.1],
      [-0.02, -0.05, -0.14],
      [-0.04, -0.08, -0.08],
      [-0.02, -0.05, -0.14],
      [-0.04, -0.08, -0.1],
      [0, 0, 0],
    ]),
    qTrack('LeftUpperArm', wavT, [
      [0.05, 0, 0.16],
      [0.08, 0, 0.2],
      [0.06, 0, 0.18],
      [0.08, 0, 0.2],
      [0.06, 0, 0.18],
      [0.08, 0, 0.2],
      [0.05, 0, 0.16],
    ]),
    qTrack('LeftLowerArm', wavT, [
      [-0.25, 0, 0],
      [-0.3, 0, 0],
      [-0.26, 0, 0],
      [-0.3, 0, 0],
      [-0.26, 0, 0],
      [-0.3, 0, 0],
      [-0.25, 0, 0],
    ]),
    qTrack('RightUpperArm', wavT, [
      [-0.2, 0, -2.15],
      [-0.25, 0.1, -2.38],
      [-0.22, 0.1, -2.25],
      [-0.25, 0.1, -2.38],
      [-0.22, 0.1, -2.25],
      [-0.25, 0.1, -2.38],
      [-0.2, 0, -2.15],
    ]),
    qTrack('RightLowerArm', wavT, [
      [-0.1, 0, -0.4],
      [-0.15, 0, 0.38],
      [-0.1, 0, -0.45],
      [-0.15, 0, 0.38],
      [-0.1, 0, -0.45],
      [-0.15, 0, 0.38],
      [-0.1, 0, -0.4],
    ]),
    qTrack('RightHand', wavT, [
      [0, Math.PI * 0.5, 0],
      [0, Math.PI * 0.5, 0.15],
      [0, Math.PI * 0.5, -0.15],
      [0, Math.PI * 0.5, 0.15],
      [0, Math.PI * 0.5, -0.15],
      [0, Math.PI * 0.5, 0.15],
      [0, Math.PI * 0.5, 0],
    ]),
  ]);

  // 8. EXPLAIN / TALK PRESENTER (3.6s)
  const expT = [0, 0.6, 1.2, 1.8, 2.4, 3.0, 3.6];
  const explain = mergeClipTracks('explain', 3.6, [
    vTrack('Hips', expT, [
      [0, 0.86, 0],
      [-0.015, 0.858, 0],
      [0, 0.862, 0],
      [0.018, 0.856, 0],
      [0.01, 0.862, 0],
      [-0.01, 0.858, 0],
      [0, 0.86, 0],
    ]),
    qTrack('Chest', expT, [
      [0.02, 0.04, 0],
      [0.05, 0.12, -0.02],
      [0.03, 0.02, 0.02],
      [0.06, -0.1, 0.03],
      [0.03, -0.05, 0],
      [0.04, 0.08, -0.02],
      [0.02, 0.04, 0],
    ]),
    qTrack('Head', expT, [
      [0.02, -0.04, 0],
      [-0.04, -0.08, 0.04],
      [0.05, 0.02, -0.03],
      [-0.02, 0.09, -0.05],
      [0.04, 0.03, 0.03],
      [-0.03, -0.06, 0.02],
      [0.02, -0.04, 0],
    ]),
    qTrack('RightUpperArm', expT, [
      [-0.25, 0.1, -0.25],
      [-0.55, 0.2, -0.42],
      [-0.38, 0.15, -0.3],
      [-0.22, 0.05, -0.18],
      [-0.45, 0.2, -0.35],
      [-0.58, 0.18, -0.45],
      [-0.25, 0.1, -0.25],
    ]),
    qTrack('RightLowerArm', expT, [
      [-1.05, 0, -0.15],
      [-1.32, 0, -0.35],
      [-1.12, 0, -0.1],
      [-0.65, 0, 0],
      [-1.2, 0, -0.22],
      [-1.35, 0, -0.3],
      [-1.05, 0, -0.15],
    ]),
    qTrack('RightHand', expT, [
      [0, 0.6, 0],
      [0, 0.9, 0.18],
      [0, 0.7, -0.1],
      [0, 0.2, 0],
      [0, 0.85, 0.12],
      [0, 0.95, 0.2],
      [0, 0.6, 0],
    ]),
    qTrack('LeftUpperArm', expT, [
      [-0.18, -0.05, 0.18],
      [-0.25, -0.1, 0.2],
      [-0.48, -0.18, 0.36],
      [-0.62, -0.2, 0.44],
      [-0.35, -0.12, 0.26],
      [-0.2, -0.08, 0.18],
      [-0.18, -0.05, 0.18],
    ]),
    qTrack('LeftLowerArm', expT, [
      [-0.55, 0, 0],
      [-0.72, 0, 0.1],
      [-1.28, 0, 0.28],
      [-1.36, 0, 0.34],
      [-0.95, 0, 0.18],
      [-0.62, 0, 0.05],
      [-0.55, 0, 0],
    ]),
    qTrack('LeftHand', expT, [
      [0, -0.2, 0],
      [0, -0.4, 0],
      [0, -0.85, -0.15],
      [0, -0.95, -0.2],
      [0, -0.6, -0.08],
      [0, -0.3, 0],
      [0, -0.2, 0],
    ]),
  ]);

  // 9. SIT POSE (3.0s)
  const sitT = [0, 1.5, 3.0];
  const sit = mergeClipTracks('sit', 3.0, [
    vTrack('Hips', sitT, [
      [0, 0.525, -0.03],
      [0, 0.525, -0.03],
      [0, 0.525, -0.03],
    ]),
    qTrack('Spine', sitT, [
      [0.06, 0, 0],
      [0.09, 0.02, 0],
      [0.06, 0, 0],
    ]),
    qTrack('Chest', sitT, [
      [-0.04, 0, 0],
      [-0.07, -0.03, 0],
      [-0.04, 0, 0],
    ]),
    qTrack('Head', sitT, [
      [0.02, 0.04, 0],
      [0.05, -0.05, 0.03],
      [0.02, 0.04, 0],
    ]),
    qTrack('LeftUpperLeg', sitT, [
      [-1.48, 0.08, 0],
      [-1.48, 0.08, 0],
      [-1.48, 0.08, 0],
    ]),
    qTrack('LeftLowerLeg', sitT, [
      [1.48, 0, 0],
      [1.48, 0, 0],
      [1.48, 0, 0],
    ]),
    qTrack('RightUpperLeg', sitT, [
      [-1.48, -0.08, 0],
      [-1.48, -0.08, 0],
      [-1.48, -0.08, 0],
    ]),
    qTrack('RightLowerLeg', sitT, [
      [1.48, 0, 0],
      [1.48, 0, 0],
      [1.48, 0, 0],
    ]),
    qTrack('LeftUpperArm', sitT, [
      [-0.22, 0, 0.16],
      [-0.26, 0, 0.18],
      [-0.22, 0, 0.16],
    ]),
    qTrack('LeftLowerArm', sitT, [
      [-0.85, 0, -0.18],
      [-0.92, 0, -0.16],
      [-0.85, 0, -0.18],
    ]),
    qTrack('RightUpperArm', sitT, [
      [-0.22, 0, -0.16],
      [-0.3, 0.05, -0.2],
      [-0.22, 0, -0.16],
    ]),
    qTrack('RightLowerArm', sitT, [
      [-0.85, 0, 0.18],
      [-1.05, 0, 0.2],
      [-0.85, 0, 0.18],
    ]),
  ]);

  // 10. CELEBRATE JUMP (1.6s)
  const celT = [0, 0.25, 0.65, 1.05, 1.32, 1.6];
  const celebrate = mergeClipTracks('celebrate', 1.6, [
    vTrack('Hips', celT, [
      [0, 0.86, 0],
      [0, 0.72, 0],
      [0, 1.18, 0],
      [0, 0.74, 0],
      [0, 0.88, 0],
      [0, 0.86, 0],
    ]),
    qTrack('Chest', celT, [
      [0, 0, 0],
      [0.22, 0, 0],
      [-0.14, 0, 0],
      [0.16, 0, 0],
      [-0.03, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('Head', celT, [
      [0, 0, 0],
      [0.12, 0, 0],
      [-0.16, 0, 0.06],
      [0.1, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('LeftUpperLeg', celT, [
      [0, 0, 0],
      [-0.65, 0, 0],
      [0.15, 0, 0.12],
      [-0.55, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('LeftLowerLeg', celT, [
      [0, 0, 0],
      [1.15, 0, 0],
      [0.55, 0, 0],
      [0.95, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('RightUpperLeg', celT, [
      [0, 0, 0],
      [-0.65, 0, 0],
      [0.15, 0, -0.12],
      [-0.55, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('RightLowerLeg', celT, [
      [0, 0, 0],
      [1.15, 0, 0],
      [0.55, 0, 0],
      [0.95, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]),
    qTrack('LeftUpperArm', celT, [
      [0.05, 0, 0.14],
      [0.4, 0, 0.3],
      [-0.35, 0, 2.55],
      [0.2, 0, 0.4],
      [-0.05, 0, 0.2],
      [0.05, 0, 0.14],
    ]),
    qTrack('LeftLowerArm', celT, [
      [-0.2, 0, 0],
      [-0.6, 0, 0],
      [-0.2, 0, -0.2],
      [-0.5, 0, 0],
      [-0.2, 0, 0],
      [-0.2, 0, 0],
    ]),
    qTrack('RightUpperArm', celT, [
      [0.05, 0, -0.14],
      [0.4, 0, -0.3],
      [-0.35, 0, -2.55],
      [0.2, 0, -0.4],
      [-0.05, 0, -0.2],
      [0.05, 0, -0.14],
    ]),
    qTrack('RightLowerArm', celT, [
      [-0.2, 0, 0],
      [-0.6, 0, 0],
      [-0.2, 0, 0.2],
      [-0.5, 0, 0],
      [-0.2, 0, 0],
      [-0.2, 0, 0],
    ]),
  ]);

  // 11. 360 TURNAROUND (4.0s)
  const t360 = [0, 1.0, 2.0, 3.0, 4.0];
  const turnaround = mergeClipTracks('turnaround', 4.0, [
    qTrack(
      'root',
      t360,
      [
        [0, 0, 0],
        [0, Math.PI * 0.5, 0],
        [0, Math.PI, 0],
        [0, Math.PI * 1.5, 0],
        [0, Math.PI * 2, 0],
      ],
      THREE.InterpolateLinear
    ),
    qTrack('LeftUpperArm', [0, 2.0, 4.0], [
      [0.04, 0, 0.14],
      [0.04, 0, 0.16],
      [0.04, 0, 0.14],
    ]),
    qTrack('RightUpperArm', [0, 2.0, 4.0], [
      [0.04, 0, -0.14],
      [0.04, 0, -0.16],
      [0.04, 0, -0.14],
    ]),
    qTrack('LeftLowerArm', [0, 2.0, 4.0], [
      [-0.14, 0, 0],
      [-0.18, 0, 0],
      [-0.14, 0, 0],
    ]),
    qTrack('RightLowerArm', [0, 2.0, 4.0], [
      [-0.14, 0, 0],
      [-0.18, 0, 0],
      [-0.14, 0, 0],
    ]),
  ]);

  return {
    idle,
    walk,
    run,
    squat,
    climb,
    swim,
    wave,
    explain,
    sit,
    celebrate,
    turnaround,
  };
}
