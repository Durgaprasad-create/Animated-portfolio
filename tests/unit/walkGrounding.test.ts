import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  SECONDARY_MOTION_BONES,
  WALK_SCENE_BOUNDS,
  applySecondaryWalkClothAndHairMotion,
  applySmartphoneHoldAndTapPose,
  applyWalkToePushOffRoll,
  computeZeroSlideStepAdvance,
  roadCrownY,
  sampleWalkMinSoleY,
} from '@/experience/character/walkGrounding';

describe('walk grounding and secondary motion math', () => {
  it('computes parabolic road crown surface elevation accurately', () => {
    expect(roadCrownY(0)).toBeCloseTo(0.028, 5);
    expect(roadCrownY(3.35)).toBeCloseTo(0, 5);
    expect(roadCrownY(-3.35)).toBeCloseTo(0, 5);
    expect(roadCrownY(1.5)).toBeGreaterThan(0);
    expect(roadCrownY(1.5)).toBeLessThan(0.028);
  });

  it('wraps periodic min sole curve smoothly without boundary seams', () => {
    expect(sampleWalkMinSoleY(0)).toBeCloseTo(sampleWalkMinSoleY(1), 5);
    expect(sampleWalkMinSoleY(0.5)).toBeLessThanOrEqual(0.015);
    expect(sampleWalkMinSoleY(0.42)).toBeLessThan(0);
  });

  it('tracks forward step advance from the lower stance foot within calibrated bounds', () => {
    const cycleDuration = WALK_SCENE_BOUNDS.defaultCycleDurationSec;
    const delta = 1 / 60;
    const expected = (WALK_SCENE_BOUNDS.strideMetersPerCycle / cycleDuration) * delta;

    // When left foot is clearly planted lower, leftDeltaZ governs step advance
    const advanceLeftPlanted = computeZeroSlideStepAdvance({
      deltaSec: delta,
      cycleDurationSec: cycleDuration,
      leftDeltaZ: expected * 1.1,
      rightDeltaZ: -0.04,
      leftHeightY: 0.04,
      rightHeightY: 0.14,
    });
    expect(advanceLeftPlanted).toBeGreaterThan(expected * 0.9);
    expect(advanceLeftPlanted).toBeLessThan(expected * 1.3);

    // Zero delta never moves backwards or produces NaN
    expect(
      computeZeroSlideStepAdvance({
        deltaSec: 0,
        cycleDurationSec: cycleDuration,
        leftDeltaZ: 0.1,
        rightDeltaZ: 0.1,
        leftHeightY: 0,
        rightHeightY: 0,
      }),
    ).toBe(0);
  });

  it('does not infinitely accumulate rotations on un-keyframed hair/hood secondary bones', () => {
    const bonesByName = new Map<string, THREE.Bone>();
    const restEulerByName = new Map<string, THREE.Euler>();
    const animatedBoneNames = new Set<string>(['J_Bip_L_ToeBase', 'J_Bip_R_ToeBase']);

    const boneNames = [
      'J_Bip_L_ToeBase',
      'J_Bip_R_ToeBase',
      SECONDARY_MOTION_BONES.hood,
      SECONDARY_MOTION_BONES.hairBackAndNape[0],
      SECONDARY_MOTION_BONES.hoodStrings[1],
    ];
    for (const name of boneNames) {
      if (!name) continue;
      const bone = new THREE.Bone();
      bone.name = name;
      bonesByName.set(name, bone);
      restEulerByName.set(name, bone.rotation.clone());
    }

    for (let i = 0; i < 60; i += 1) {
      applySecondaryWalkClothAndHairMotion(
        bonesByName,
        restEulerByName,
        animatedBoneNames,
        0.25,
        1.5,
      );
    }

    const hood = bonesByName.get(SECONDARY_MOTION_BONES.hood)!;
    const napeHair = bonesByName.get(SECONDARY_MOTION_BONES.hairBackAndNape[0])!;
    expect(Math.abs(hood.rotation.x)).toBeLessThan(0.2);
    expect(Math.abs(napeHair.rotation.x)).toBeLessThan(0.2);

    applyWalkToePushOffRoll(bonesByName, 0.45);
    expect(bonesByName.get('J_Bip_R_ToeBase')!.rotation.x).toBeGreaterThanOrEqual(0);
  });

  it('blends smartphone hold pose and thumb tap motion cleanly without NaN', () => {
    const bonesByName = new Map<string, THREE.Bone>();
    for (const name of [
      'J_Bip_C_Head',
      'J_Bip_R_UpperArm',
      'J_Bip_R_LowerArm',
      'J_Bip_R_Hand',
      'J_Bip_R_Thumb1',
      'J_Bip_R_Thumb2',
      'J_Bip_R_Thumb3',
    ]) {
      const b = new THREE.Bone();
      b.name = name;
      bonesByName.set(name, b);
    }

    applySmartphoneHoldAndTapPose(bonesByName, 0, 0, 0);
    expect(bonesByName.get('J_Bip_R_LowerArm')!.rotation.y).toBe(0);

    applySmartphoneHoldAndTapPose(bonesByName, 1, 0.5, 0);
    expect(bonesByName.get('J_Bip_R_LowerArm')!.rotation.y).toBeGreaterThan(1.0);
    expect(bonesByName.get('J_Bip_R_Hand')!.rotation.x).toBeGreaterThan(1.5);
    expect(Number.isFinite(bonesByName.get('J_Bip_R_Thumb1')!.rotation.x)).toBe(true);
  });
});
