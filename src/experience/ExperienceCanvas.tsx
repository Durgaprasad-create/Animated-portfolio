import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { LoadingScreen } from '@/components/LoadingScreen';
import { WebGLFallback } from '@/components/WebGLFallback';
import { useExperienceStore } from '@/state/useExperienceStore';

interface ExperienceCanvasProps {
  children: ReactNode;
  className?: string;
  cameraPosition?: [number, number, number];
  cameraFov?: number;
  cameraNear?: number;
  cameraFar?: number;
  logarithmicDepthBuffer?: boolean;
  frameloop?: 'always' | 'demand' | 'never';
  loadingLabel?: string;
  showPortfolioFallbackLink?: boolean;
  onReady?: () => void;
}

export function ExperienceCanvas({
  children,
  className = 'h-full w-full',
  cameraPosition = [3.2, 2.2, 4.4],
  cameraFov = 42,
  cameraNear = 0.05,
  cameraFar = 100,
  logarithmicDepthBuffer = false,
  frameloop = 'always',
  loadingLabel = 'Loading 3D scene…',
  showPortfolioFallbackLink = true,
  onReady,
}: ExperienceCanvasProps) {
  const webglSupported = useExperienceStore((state) => state.webglSupported);
  const reducedMotion = useExperienceStore((state) => state.reducedMotion);
  const [contextLost, setContextLost] = useState(false);
  const [canvasElement, setCanvasElement] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasElement) {
      return;
    }

    const onLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };

    canvasElement.addEventListener('webglcontextlost', onLost);
    canvasElement.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvasElement.removeEventListener('webglcontextlost', onLost);
      canvasElement.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [canvasElement]);

  const handleCreated = useCallback(
    (state: RootState) => {
      setCanvasElement(state.gl.domElement);
      onReady?.();
    },
    [onReady],
  );

  if (!webglSupported || contextLost) {
    return (
      <WebGLFallback
        title={contextLost ? 'WebGL Context Interrupted' : '3D Scene Unavailable'}
        showPortfolioLink={showPortfolioFallbackLink}
      />
    );
  }

  return (
    <ErrorBoundary
      fallback={
        <WebGLFallback
          title="3D Renderer Fallback"
          description="An unexpected rendering or asset error occurred while initializing the 3D scene."
          showPortfolioLink={showPortfolioFallbackLink}
        />
      }
    >
      <div className={className}>
        <Suspense fallback={<LoadingScreen label={loadingLabel} />}>
          <Canvas
            shadows
            frameloop={frameloop}
            dpr={reducedMotion ? [1, 1.25] : [1, 2]}
            camera={{
              position: cameraPosition,
              fov: cameraFov,
              near: cameraNear,
              far: cameraFar,
            }}
            gl={{ antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer }}
            style={{ width: '100%', height: '100%', display: 'block' }}
            onCreated={handleCreated}
          >
            {children}
          </Canvas>
        </Suspense>
      </div>
    </ErrorBoundary>
  );
}
