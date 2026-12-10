'use client';

import dynamic from 'next/dynamic';
import { useCallback, useState } from 'react';
import { BuildingElevation } from './BuildingElevation';
import { CanvasErrorBoundary } from './CanvasErrorBoundary';
import { useSceneSupport } from './useSceneSupport';

const BuildingCanvas = dynamic(() => import('./scene/BuildingCanvas'), { ssr: false });

interface BuildingStageProps {
  focusRef: React.MutableRefObject<number>;
  activeFloorIndex: number;
  onSelectFloor?: (index: number) => void;
  className?: string;
}

/** The calling house: a WebGL model where the device can take it, otherwise a drawn elevation. */
export function BuildingStage({ focusRef, activeFloorIndex, onSelectFloor, className = '' }: BuildingStageProps) {
  const canRender3d = useSceneSupport();
  const [hasFailed, setHasFailed] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const handleFail = useCallback(() => setHasFailed(true), []);
  const handleReady = useCallback(() => setIsReady(true), []);

  const showCanvas = canRender3d && !hasFailed;
  // Turning reduced motion back off remounts the canvas, so readiness only counts while it is shown.
  const isCanvasReady = showCanvas && isReady;

  return (
    <div className={`h-full w-full ${className}`}>
      <div className="relative h-full w-full overflow-hidden">
        {!isCanvasReady && (
          // Below lg the drawing stops short of the bottom, where the hero text sits.
          <div className="absolute inset-x-0 top-0 h-[calc(100%-15rem)] px-4 pt-4 sm:h-[calc(100%-18rem)] lg:left-[40%] lg:h-full lg:pb-6">
            <BuildingElevation activeFloorIndex={activeFloorIndex} className="h-full w-full" />
          </div>
        )}
        {showCanvas && (
          <div className={`absolute inset-0 ${isReady ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
            <CanvasErrorBoundary onError={handleFail}>
              <BuildingCanvas focusRef={focusRef} onSelectFloor={onSelectFloor} onReady={handleReady} onContextLost={handleFail} />
            </CanvasErrorBoundary>
          </div>
        )}
      </div>
    </div>
  );
}
