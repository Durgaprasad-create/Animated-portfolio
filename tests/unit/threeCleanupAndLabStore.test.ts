import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { deriveSmartphoneSurfaceState } from '@/experience/smartphone/SmartphoneController';
import { useAnimationLabStore } from '@/state/useAnimationLabStore';
import { disposeAnimationMixer, disposeObject3D } from '@/utils/threeCleanup';

describe('threeCleanup & animation lab state', () => {
  it('disposes geometry, materials, and attached textures on Object3D cleanup', () => {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const texture = new THREE.Texture();
    const material = new THREE.MeshStandardMaterial({ map: texture });
    const mesh = new THREE.Mesh(geometry, material);

    const geoSpy = vi.spyOn(geometry, 'dispose');
    const matSpy = vi.spyOn(material, 'dispose');
    const texSpy = vi.spyOn(texture, 'dispose');

    disposeObject3D(mesh);

    expect(geoSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
  });

  it('stops actions and uncaches root on AnimationMixer disposal', () => {
    const root = new THREE.Group();
    const mixer = new THREE.AnimationMixer(root);

    const stopSpy = vi.spyOn(mixer, 'stopAllAction');
    const uncacheSpy = vi.spyOn(mixer, 'uncacheRoot');

    disposeAnimationMixer(mixer, root);

    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(uncacheSpy).toHaveBeenCalledWith(root);
  });

  it('manages animation playback, speed clamping, and camera presets in AnimationLabStore', () => {
    const store = useAnimationLabStore.getState();
    store.setClips([
      { name: 'LabBeaconCycle', duration: 4.0 },
      { name: 'LabRingOrbit', duration: 4.0 },
    ]);

    expect(useAnimationLabStore.getState().activeClipName).toBe('LabBeaconCycle');

    store.pause();
    expect(useAnimationLabStore.getState().isPlaying).toBe(false);

    store.play();
    expect(useAnimationLabStore.getState().isPlaying).toBe(true);

    store.setNormalizedTime(0.65);
    store.resetPlayback();
    expect(useAnimationLabStore.getState().isPlaying).toBe(false);
    expect(useAnimationLabStore.getState().normalizedTime).toBe(0);
    expect(useAnimationLabStore.getState().resetCounter).toBeGreaterThan(0);

    store.setPlaybackSpeed(5);
    expect(useAnimationLabStore.getState().playbackSpeed).toBe(2);

    store.setCameraPreset('overShoulder');
    expect(useAnimationLabStore.getState().cameraPreset).toBe('overShoulder');
    expect(useAnimationLabStore.getState().scrollSyncEnabled).toBe(false);
  });

  it('derives smartphone notification & portal states accurately', () => {
    expect(deriveSmartphoneSurfaceState('CITY_IDLE').visible).toBe(false);

    const visibleState = deriveSmartphoneSurfaceState('PHONE_VISIBLE');
    expect(visibleState.visible).toBe(true);
    expect(visibleState.notificationExpanded).toBe(true);
    expect(visibleState.portalActive).toBe(false);
    expect(visibleState.payload).toEqual({
      sender: 'Durga',
      message: 'Hi',
      displayTime: '09:24',
    });

    expect(deriveSmartphoneSurfaceState('PORTFOLIO_ACTIVE').portalActive).toBe(true);
  });
});
