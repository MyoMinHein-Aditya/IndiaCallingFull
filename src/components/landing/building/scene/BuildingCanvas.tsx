'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { clampFocus } from '../focus';
import { useMediaQuery } from '../../useMediaQuery';
import { BuildingModel } from './BuildingModel';
import { CameraRig } from './CameraRig';
import { Lighting } from './Lighting';
import { SceneResourcesProvider } from './SceneResources';
import { Surroundings } from './Surroundings';
import type { FocusRef } from './types';

interface BuildingCanvasProps {
  focusRef: FocusRef;
  onSelectFloor?: (index: number) => void;
  onReady: () => void;
  onContextLost: () => void;
}

export default function BuildingCanvas({ focusRef, onSelectFloor, onReady, onContextLost }: BuildingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dampedFocusRef = useRef(clampFocus(focusRef.current));
  const [isVisible, setIsVisible] = useState(true);
  const isWide = useMediaQuery('(min-width: 1024px)');
  const isSmall = useMediaQuery('(max-width: 767px)');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting));
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="h-full w-full">
      {/* Shadow settings cannot change on a live renderer, so a size class change remounts. */}
      <Canvas
        key={isSmall ? 'small' : 'large'}
        flat
        shadows={isSmall ? false : 'soft'}
        dpr={[1, isSmall ? 1.5 : 1.75]}
        frameloop={isVisible ? 'demand' : 'never'}
        camera={{ fov: 30, near: 1, far: 400 }}
        gl={{ antialias: true, alpha: true }}
      >
        <SceneResourcesProvider>
          <CameraRig targetRef={focusRef} focusRef={dampedFocusRef} isWide={isWide} />
          <Lighting focusRef={dampedFocusRef} hasShadows={!isSmall} />
          <BuildingModel focusRef={dampedFocusRef} onSelectFloor={onSelectFloor} />
          <Surroundings />
        </SceneResourcesProvider>
        <CanvasEvents onReady={onReady} onContextLost={onContextLost} />
      </Canvas>
    </div>
  );
}

/** Reports the first rendered frame and a lost WebGL context to the page. */
function CanvasEvents({ onReady, onContextLost }: Pick<BuildingCanvasProps, 'onReady' | 'onContextLost'>) {
  const canvas = useThree((state) => state.gl.domElement);
  const hasReportedRef = useRef(false);

  useFrame(() => {
    if (hasReportedRef.current) return;
    hasReportedRef.current = true;
    onReady();
  });

  useEffect(() => {
    canvas.addEventListener('webglcontextlost', onContextLost);
    return () => canvas.removeEventListener('webglcontextlost', onContextLost);
  }, [canvas, onContextLost]);

  return null;
}
