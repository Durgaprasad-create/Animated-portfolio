import { useEffect, type ReactNode } from 'react';
import { useReducedMotionSync } from '@/hooks/useReducedMotion';
import { useWebGLSupportSync } from '@/hooks/useWebGLSupport';
import { useAudioStore } from '@/state/useAudioStore';

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  useReducedMotionSync();
  useWebGLSupportSync();
  const disposeAudio = useAudioStore((state) => state.disposeAudio);

  useEffect(() => {
    return () => {
      disposeAudio();
    };
  }, [disposeAudio]);

  return <>{children}</>;
}
