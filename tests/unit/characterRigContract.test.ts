import { describe, expect, it } from 'vitest';
import {
  CHARACTER_ANIMATION_CLIPS,
  CHARACTER_RIG_BONES,
} from '@/experience/character/CharacterRigController';
import { MODEL_ASSETS } from '@/utils/assetPaths';

describe('character rig and asset contract', () => {
  it('points to the browser-ready character GLB path', () => {
    expect(MODEL_ASSETS.character).toBe('/models/character/character.glb');
  });

  it('defines Idle and Walk animation clip names', () => {
    expect(CHARACTER_ANIMATION_CLIPS.idle).toBe('Idle');
    expect(CHARACTER_ANIMATION_CLIPS.walk).toBe('Walk');
  });

  it('defines complete bone requirements for future locomotion, phone holding, and thumb tapping', () => {
    expect(CHARACTER_RIG_BONES.core).toContain('J_Bip_C_Hips');
    expect(CHARACTER_RIG_BONES.core).toContain('J_Bip_C_Head');
    expect(CHARACTER_RIG_BONES.locomotion).toContain('J_Bip_L_ToeBase');
    expect(CHARACTER_RIG_BONES.locomotion).toContain('J_Bip_R_ToeBase');
    expect(CHARACTER_RIG_BONES.phoneRetrieval).toContain('J_Bip_R_Hand');
    expect(CHARACTER_RIG_BONES.thumbTapping).toContain('J_Bip_R_Thumb1');
    expect(CHARACTER_RIG_BONES.thumbTapping).toContain('J_Bip_R_Thumb3');
  });
});
