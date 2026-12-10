'use client';

import { useEffect, useState } from 'react';
import { useMediaQuery } from '../useMediaQuery';

const MIN_DEVICE_MEMORY_GB = 2;

function hasWebGl2(): boolean {
  const context = document.createElement('canvas').getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
}

function isLowMemoryDevice(): boolean {
  // deviceMemory is only reported by some browsers.
  const { deviceMemory } = navigator as Navigator & { deviceMemory?: number };
  return deviceMemory !== undefined && deviceMemory <= MIN_DEVICE_MEMORY_GB;
}

/** True once we know this visitor should get the 3D scene. False on the server and first render. */
export function useSceneSupport(): boolean {
  const [isCapable, setIsCapable] = useState(false);
  const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    setIsCapable(!isLowMemoryDevice() && hasWebGl2());
  }, []);

  return isCapable && !prefersReducedMotion;
}
