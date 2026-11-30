import { describe, expect, it } from 'vitest';
import {
  DISTANT_PEDESTRIAN_ANCHORS,
  ENVIRONMENT_CAMERA_ORDER,
  ENVIRONMENT_CAMERA_PRESETS,
  HYBRID_PIPELINE_EVALUATION,
  STREET_CLEAR_CORRIDOR,
} from '@/experience/environment/environmentConfig';
import { ENVIRONMENT_TEXTURES, MODEL_ASSETS } from '@/utils/assetPaths';

describe('morning street environment contract', () => {
  it('points to browser-ready environment model and hybrid 2.5D backdrop paths', () => {
    expect(MODEL_ASSETS.morningStreet).toBe('/models/environment/morning-street.glb');
    expect(ENVIRONMENT_TEXTURES.skyMorning).toBe('/textures/environment/sky-painted-morning.webp');
    expect(ENVIRONMENT_TEXTURES.distantHorizon).toBe(
      '/textures/environment/painted-distant-horizon.webp',
    );
  });

  it('uses the wide elevated rear-facing vista as primary camera with clear walk space', () => {
    const primary = ENVIRONMENT_CAMERA_PRESETS.primaryVista;
    expect(primary.position[1]).toBeGreaterThan(1.8);
    expect(primary.position[2]).toBeGreaterThan(primary.target[2]);
    expect(STREET_CLEAR_CORRIDOR.walkLaneWidth).toBeGreaterThanOrEqual(2.0);
    expect(STREET_CLEAR_CORRIDOR.roadHalfWidth).toBeGreaterThan(
      STREET_CLEAR_CORRIDOR.walkLaneWidth * 0.5,
    );
  });

  it('defines distinct camera inspection presets and distant pedestrian anchor slots', () => {
    expect(ENVIRONMENT_CAMERA_ORDER.length).toBeGreaterThanOrEqual(5);
    expect(DISTANT_PEDESTRIAN_ANCHORS.length).toBeGreaterThanOrEqual(2);
    for (const anchor of DISTANT_PEDESTRIAN_ANCHORS) {
      expect(Math.abs(anchor.position[0])).toBeGreaterThanOrEqual(
        STREET_CLEAR_CORRIDOR.sidewalkInnerX,
      );
      expect(Math.abs(anchor.position[0])).toBeLessThanOrEqual(
        STREET_CLEAR_CORRIDOR.sidewalkOuterX,
      );
    }
    expect(HYBRID_PIPELINE_EVALUATION.layers.length).toBe(4);
  });
});
