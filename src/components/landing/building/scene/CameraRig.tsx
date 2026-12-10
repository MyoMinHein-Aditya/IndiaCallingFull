import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { clampFocus } from '../focus';
import { poseAt } from './cameraPoses';
import type { FocusRef } from './types';

const DAMPING = 6;
const SETTLED = 0.001;
/** Longest step used for damping; in demand mode the first frame after a rest has a huge delta. */
const MAX_DELTA = 1 / 30;

/** The building's share of the canvas, and how far its centre moves (fractions of the canvas). */
const WIDE_LAYOUT = { widthShare: 0.56, heightShare: 0.92, shiftRight: 0.2, shiftUp: 0 };
const NARROW_LAYOUT = { widthShare: 0.94, heightShare: 0.55, shiftRight: 0, shiftUp: 0.2 };

interface CameraRigProps {
  /** Raw scroll position from the page. */
  targetRef: FocusRef;
  /** Damped position, written here and read by the rest of the scene. */
  focusRef: FocusRef;
  isWide: boolean;
}

export function CameraRig({ targetRef, focusRef, isWide }: CameraRigProps) {
  const get = useThree((state) => state.get);
  const invalidate = useThree((state) => state.invalidate);
  const requestedRef = useRef(Number.NaN);

  // Frames are rendered on demand and a ref change does not ask for one, so watch it.
  useEffect(() => {
    requestedRef.current = Number.NaN;
    let handle = requestAnimationFrame(function watch() {
      const isPaused = get().frameloop === 'never';
      // Forget the last value while paused so a frame is drawn on return.
      if (isPaused) requestedRef.current = Number.NaN;
      else if (targetRef.current !== requestedRef.current) {
        requestedRef.current = targetRef.current;
        invalidate();
      }
      handle = requestAnimationFrame(watch);
    });
    return () => cancelAnimationFrame(handle);
  }, [get, invalidate, targetRef, isWide]);

  // Priority -1: runs before the other frame callbacks, which read focusRef.
  useFrame((state, delta) => {
    const goal = clampFocus(targetRef.current);
    const next = THREE.MathUtils.damp(focusRef.current, goal, DAMPING, Math.min(delta, MAX_DELTA));
    const isSettled = Math.abs(next - goal) < SETTLED;
    focusRef.current = isSettled ? goal : next;

    const camera = state.camera as THREE.PerspectiveCamera;
    const { width, height } = state.size;
    const layout = isWide ? WIDE_LAYOUT : NARROW_LAYOUT;
    const pose = poseAt(focusRef.current, isWide);

    const visibleHeight = Math.max(
      pose.frameHeight / layout.heightShare,
      pose.frameWidth / ((width / height) * layout.widthShare),
    );
    const distance = visibleHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));

    camera.position
      .set(Math.sin(pose.yaw) * Math.cos(pose.pitch), Math.sin(pose.pitch), Math.cos(pose.yaw) * Math.cos(pose.pitch))
      .multiplyScalar(distance)
      .add(pose.target);
    camera.lookAt(pose.target);
    // A negative x offset moves the picture right, a positive y offset moves it up.
    camera.setViewOffset(width, height, -layout.shiftRight * width, layout.shiftUp * height, width, height);

    if (!isSettled) state.invalidate();
  }, -1);

  return null;
}
