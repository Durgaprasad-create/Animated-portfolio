import { useEffect } from 'react';
import { useExperienceStore } from '@/state/useExperienceStore';

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const context =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(context);
  } catch {
    return false;
  }
}

export function useWebGLSupportSync(): boolean {
  const webglSupported = useExperienceStore((state) => state.webglSupported);
  const setWebglSupported = useExperienceStore((state) => state.setWebglSupported);

  useEffect(() => {
    setWebglSupported(detectWebGLSupport());
  }, [setWebglSupported]);

  return webglSupported;
}
