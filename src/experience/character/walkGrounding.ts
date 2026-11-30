import * as THREE from 'three';

export const WALK_SCENE_BOUNDS = {
  startX: 0,
  startZ: 4.8,
  loopResetZ: -46.5,
  strideMetersPerCycle: 1.18,
  defaultCycleDurationSec: 31 / 30,
} as const;

/**
 * Lowest sneaker sole height relative to armature root across the 32-frame `Walk` cycle
 * with push-off toe dorsiflexion applied (sampled directly from `durga-character.blend`).
 */
const WALK_MIN_SOLE_SAMPLES: readonly number[] = [
  -0.0722, -0.0505, -0.0205, 0.0108, 0.0097, 0.0076, 0.0044, 0.0006, -0.0185, -0.0432, -0.0628,
  -0.0764, -0.083, -0.0837, -0.0806, -0.0753, -0.0631, -0.0361, -0.0047, 0.0102, 0.0084, 0.0057,
  0.0026, -0.0058, -0.0317, -0.0536, -0.0704, -0.0804, -0.0838, -0.0824, -0.0779, -0.0722,
];

export const SECONDARY_MOTION_BONES = {
  hood: 'J_Sec_C_Hood',
  hoodStrings: [
    'J_Sec_L_HoodString1',
    'J_Sec_L_HoodString2',
    'J_Sec_R_HoodString1',
    'J_Sec_R_HoodString2',
  ],
  hairBackAndNape: [
    'HairJoint-ae3025ea-7a15-4b14-b090-b06fd78b1f63',
    'HairJoint-167fcdf0-79dc-43c6-8e43-5e998fa080f7',
    'HairJoint-6813f7c8-fd84-41ff-8372-ac83eaf2910c',
    'HairJoint-1e5424e1-c68a-4f59-8efe-3c358d085041',
  ],
  hairSidesAndCrown: [
    'HairJoint-bc61f9e8-5a12-490f-91d8-adc307a33d51',
    'HairJoint-8f43ae4e-2d2a-4f61-a26c-6397e3169d38',
    'HairJoint-49aba0e8-6a83-47ea-9815-8f6a5c5011f4',
    'HairJoint-339a9df3-f3b7-4ac0-a2ac-4beee1db40bc',
    'HairJoint-d0ad1cb1-a563-4a34-9909-75e7e2d389d4',
    'HairJoint-a39a88ff-cc9b-490a-8c17-af03ede48e69',
    'HairJoint-e61a81b6-23bf-408c-b807-2ba06ec8435e',
    'HairJoint-df0106a2-645a-4bf7-89e5-4d5b46ceadf8',
    'HairJoint-b527190d-90df-4e57-9a86-3b3808e32454',
    'HairJoint-4f7293a0-9c06-4bdc-952a-52532b800cae',
    'HairJoint-82c4c5e8-c368-4b6e-a504-480e4f60cb69',
    'HairJoint-6913a169-83d6-4677-bef5-9153b9d344b0',
  ],
} as const;

/** Exact parabolic asphalt road surface elevation from `build_environment_asset.py`. */
export function roadCrownY(tx: number): number {
  const t = Math.max(-1, Math.min(1, tx / 3.35));
  return 0.028 * (1 - t * t);
}

/** Smoothly interpolated lowest sneaker sole elevation over normalized walk cycle `u in [0, 1)`. */
export function sampleWalkMinSoleY(normalizedPhase: number): number {
  const u = ((normalizedPhase % 1) + 1) % 1;
  const maxIndex = WALK_MIN_SOLE_SAMPLES.length - 1;
  const scaled = u * maxIndex;
  const i0 = Math.floor(scaled);
  const i1 = Math.min(maxIndex, i0 + 1);
  const frac = scaled - i0;
  const s0 = WALK_MIN_SOLE_SAMPLES[i0] ?? 0;
  const s1 = WALK_MIN_SOLE_SAMPLES[i1] ?? s0;
  return s0 + (s1 - s0) * frac;
}

/**
 * Corrects toe pitch during push-off so the ball and toes stay bent naturally across
 * the asphalt instead of pointing straight down through the ground.
 */
export function applyWalkToePushOffRoll(
  bonesByName: ReadonlyMap<string, THREE.Bone>,
  normalizedPhase: number,
): void {
  const ph = (((normalizedPhase % 1) + 1) % 1) * Math.PI * 2;
  const pairs: readonly [string, number][] = [
    ['J_Bip_R_ToeBase', ph],
    ['J_Bip_L_ToeBase', ph + Math.PI],
  ];

  for (const [boneName, p] of pairs) {
    const bone = bonesByName.get(boneName);
    if (!bone) {
      continue;
    }
    const pushFactor = Math.max(0, -Math.cos(p + 0.25));
    bone.rotation.x += THREE.MathUtils.degToRad(32 * pushFactor);
  }
}

/**
 * Adds gentle, phase-lagged secondary follow-through to messy hair locks, hoodie hood,
 * hood drawstrings, and subtle morning breeze response on top of the active clip pose.
 */
export function applySecondaryWalkClothAndHairMotion(
  bonesByName: ReadonlyMap<string, THREE.Bone>,
  restEulerByName: ReadonlyMap<string, THREE.Euler>,
  animatedBoneNames: ReadonlySet<string>,
  normalizedPhase: number,
  elapsedSec: number,
  breezeStrength = 1,
): void {
  const ph = (((normalizedPhase % 1) + 1) % 1) * Math.PI * 2;
  const breeze = breezeStrength;

  const prepareBone = (name: string): THREE.Bone | undefined => {
    const bone = bonesByName.get(name);
    if (!bone) {
      return undefined;
    }
    if (!animatedBoneNames.has(name)) {
      const rest = restEulerByName.get(name);
      if (rest) {
        bone.rotation.copy(rest);
      }
    }
    return bone;
  };

  // Hood bounces subtly at stride step frequency behind backpack/collar
  const hood = prepareBone(SECONDARY_MOTION_BONES.hood);
  if (hood) {
    hood.rotation.x += THREE.MathUtils.degToRad(2.2 * Math.sin(2 * ph - 0.55) - 0.8);
    hood.rotation.z += THREE.MathUtils.degToRad(1.1 * Math.sin(ph - 0.4) * breeze);
  }

  // Front hood drawstrings react softly to stride & morning air
  SECONDARY_MOTION_BONES.hoodStrings.forEach((name, idx) => {
    const bone = prepareBone(name);
    if (!bone) {
      return;
    }
    const phaseLag = idx % 2 === 1 ? -0.45 : 0;
    const side = name.includes('_L_') ? 1 : -1;
    bone.rotation.x += THREE.MathUtils.degToRad(
      2.8 * Math.sin(2 * ph + phaseLag) + 1.4 * Math.sin(elapsedSec * 1.9 + idx) * breeze,
    );
    bone.rotation.z += THREE.MathUtils.degToRad(
      1.6 * side * Math.cos(ph + phaseLag) + 0.9 * Math.cos(elapsedSec * 1.5 + idx) * breeze,
    );
  });

  // Back & nape messy dark strands bounce with lagged step rhythm + light cross-breeze
  SECONDARY_MOTION_BONES.hairBackAndNape.forEach((name, idx) => {
    const bone = prepareBone(name);
    if (!bone) {
      return;
    }
    const tier = idx % 2 === 1 ? 1.35 : 1.0;
    const flutter = Math.sin(elapsedSec * 2.1 + idx * 0.9) * breeze;
    bone.rotation.x += THREE.MathUtils.degToRad(
      (2.4 * Math.sin(2 * ph - 0.6 - idx * 0.25) + 1.1 * flutter) * tier,
    );
    bone.rotation.z += THREE.MathUtils.degToRad(
      (1.8 * Math.cos(ph - 0.4) + 1.3 * Math.sin(elapsedSec * 1.65 + idx * 1.1) * breeze) * tier,
    );
  });

  // Side locks & crown strands carry delicate ambient morning air drift
  SECONDARY_MOTION_BONES.hairSidesAndCrown.forEach((name, idx) => {
    const bone = prepareBone(name);
    if (!bone) {
      return;
    }
    const flutter = Math.sin(elapsedSec * 1.85 + idx * 0.72) * breeze;
    bone.rotation.x += THREE.MathUtils.degToRad(1.2 * Math.sin(2 * ph - 0.5) + 0.85 * flutter);
    bone.rotation.z += THREE.MathUtils.degToRad(
      1.1 * Math.cos(elapsedSec * 1.4 + idx * 0.8) * breeze,
    );
  });
}

/**
 * Computes forward ground advance (meters along travel direction) directly from the active
 * stance foot's local sweep, bounded around the calibrated cycle speed to avoid hitching
 * during heel-to-toe weight transfer transitions.
 */
export function computeZeroSlideStepAdvance(params: {
  deltaSec: number;
  cycleDurationSec: number;
  leftDeltaZ: number;
  rightDeltaZ: number;
  leftHeightY: number;
  rightHeightY: number;
}): number {
  const { deltaSec, cycleDurationSec, leftDeltaZ, rightDeltaZ, leftHeightY, rightHeightY } = params;
  if (deltaSec <= 0 || cycleDurationSec <= 0) {
    return 0;
  }

  const avgSpeed = WALK_SCENE_BOUNDS.strideMetersPerCycle / cycleDurationSec;
  const expectedStep = avgSpeed * deltaSec;

  // Weight toward whichever foot is planted lower on the road surface
  const wLeft = THREE.MathUtils.clamp(0.5 + (rightHeightY - leftHeightY) / 0.024, 0, 1);
  const wRight = 1 - wLeft;
  const rawStanceSweep = wLeft * leftDeltaZ + wRight * rightDeltaZ;

  // Keep stance lock rock-solid across planted phases while smoothing heel-toe pivot switches
  const clampedMeasured = THREE.MathUtils.clamp(
    rawStanceSweep,
    expectedStep * 0.72,
    expectedStep * 1.28,
  );
  return THREE.MathUtils.lerp(expectedStep, clampedMeasured, 0.75);
}

type BoneDegTuple = readonly [number, number, number];

const _targetBoneEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _targetBoneQuat = new THREE.Quaternion();

const PHONE_HOLD_POSE_DEG: Readonly<Record<string, BoneDegTuple>> = {
  J_Bip_C_UpperChest: [4.5, -3.0, 0],
  J_Bip_C_Neck: [-8.0, 2.5, 0],
  J_Bip_C_Head: [-13.0, 5.0, -2.0],
  J_Bip_R_Shoulder: [6.0, 10.0, -4.0],
  J_Bip_R_UpperArm: [12.0, 26.0, -72.0],
  J_Bip_R_LowerArm: [38.0, 88.0, 0],
  J_Bip_R_Hand: [110.0, -12.0, -36.0],
  J_Bip_R_Index1: [0, 0, -2.0],
  J_Bip_R_Index2: [0, 0, -6.0],
  J_Bip_R_Index3: [0, 0, -6.0],
  J_Bip_R_Middle1: [0, 0, -2.0],
  J_Bip_R_Middle2: [0, 0, -6.0],
  J_Bip_R_Middle3: [0, 0, -6.0],
  J_Bip_R_Ring1: [0, 0, -3.0],
  J_Bip_R_Ring2: [0, 0, -7.0],
  J_Bip_R_Ring3: [0, 0, -6.0],
  J_Bip_R_Little1: [0, 0, -4.0],
  J_Bip_R_Little2: [0, 0, -8.0],
  J_Bip_R_Little3: [0, 0, -6.0],
  J_Bip_R_Thumb1: [-6.0, -14.0, -10.0],
  J_Bip_R_Thumb2: [0, -10.0, -6.0],
  J_Bip_R_Thumb3: [0, 0, -6.0],
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Blends the right arm, hand, fingers, head, and torso smoothly from relaxed idle
 * through pocket reach (`0..0.28`) to smartphone reading grip (`0.28..1.0`), plus
 * natural thumb-tap curl (`tapProgress in [0, 1]`).
 */
export function applySmartphoneHoldAndTapPose(
  bonesByName: ReadonlyMap<string, THREE.Bone>,
  retrievalProgress: number,
  tapProgress: number,
  noticeProgress = 0,
): void {
  const r = THREE.MathUtils.clamp(retrievalProgress, 0, 1);
  if (r <= 0.001 && noticeProgress <= 0.001) {
    return;
  }

  // Subtle pocket-reach anticipation dip at early retrieval before raising forearm
  const reachCurve = r < 0.3 ? Math.sin((r / 0.3) * Math.PI) : 0;
  const raiseWeight = smoothstep(0.15, 1.0, r);
  const headNoticeTilt = noticeProgress * (1 - raiseWeight);

  if (headNoticeTilt > 0.001) {
    const head = bonesByName.get('J_Bip_C_Head');
    if (head) {
      head.rotation.x += THREE.MathUtils.degToRad(-5.5 * headNoticeTilt);
      head.rotation.y += THREE.MathUtils.degToRad(4.0 * headNoticeTilt);
    }
  }

  for (const [name, targetDeg] of Object.entries(PHONE_HOLD_POSE_DEG)) {
    const bone = bonesByName.get(name);
    if (!bone) {
      continue;
    }

    _targetBoneEuler.set(
      THREE.MathUtils.degToRad(targetDeg[0]),
      THREE.MathUtils.degToRad(targetDeg[1]),
      THREE.MathUtils.degToRad(targetDeg[2]),
      'XYZ',
    );
    _targetBoneQuat.setFromEuler(_targetBoneEuler);
    bone.quaternion.slerp(_targetBoneQuat, raiseWeight);
  }

  if (reachCurve > 0.001) {
    const upper = bonesByName.get('J_Bip_R_UpperArm');
    const lower = bonesByName.get('J_Bip_R_LowerArm');
    if (upper) {
      upper.rotation.x += THREE.MathUtils.degToRad(-12 * reachCurve);
      upper.rotation.z += THREE.MathUtils.degToRad(-6 * reachCurve);
    }
    if (lower) {
      lower.rotation.y += THREE.MathUtils.degToRad(18 * reachCurve);
    }
  }

  // Crisp natural thumb press across notification banner when tapped
  const tapArc = Math.sin(Math.PI * THREE.MathUtils.clamp(tapProgress, 0, 1));
  if (tapArc > 0.001) {
    const thumb1 = bonesByName.get('J_Bip_R_Thumb1');
    const thumb2 = bonesByName.get('J_Bip_R_Thumb2');
    const thumb3 = bonesByName.get('J_Bip_R_Thumb3');
    if (thumb1) {
      thumb1.rotation.x += THREE.MathUtils.degToRad(10 * tapArc);
      thumb1.rotation.y += THREE.MathUtils.degToRad(22 * tapArc);
      thumb1.rotation.z += THREE.MathUtils.degToRad(8 * tapArc);
    }
    if (thumb2) {
      thumb2.rotation.y += THREE.MathUtils.degToRad(12 * tapArc);
      thumb2.rotation.z += THREE.MathUtils.degToRad(-12 * tapArc);
    }
    if (thumb3) {
      thumb3.rotation.z += THREE.MathUtils.degToRad(-14 * tapArc);
    }
  }
}
