/** What the camera frames at each scroll position. */
import * as THREE from 'three';
import { BUILDING_HEIGHT, STOREYS } from '../facadeLayout';
import { clampFocus, HERO_FOCUS } from '../focus';

interface CameraPose {
  target: THREE.Vector3;
  /** Size of the area around the target that must stay in view, metres. */
  frameWidth: number;
  frameHeight: number;
  /** Camera angle around and above the target, radians. */
  yaw: number;
  pitch: number;
}

function poseFor(focusIndex: number, isWide: boolean): CameraPose {
  if (focusIndex === HERO_FOCUS) {
    return {
      target: new THREE.Vector3(0, BUILDING_HEIGHT / 2 - 0.8, 0),
      frameWidth: 16,
      frameHeight: BUILDING_HEIGHT + 5,
      yaw: -0.42,
      pitch: 0.1,
    };
  }
  const storey = STOREYS[focusIndex];
  return {
    target: new THREE.Vector3(0, storey.baseY + storey.height / 2, storey.frontZ),
    // Narrow screens crop to the middle bays so the open room stays legible.
    frameWidth: isWide ? 14.5 : 8.5,
    frameHeight: 7,
    yaw: -0.26,
    pitch: 0.07,
  };
}

export function poseAt(focus: number, isWide: boolean): CameraPose {
  const clamped = clampFocus(focus);
  const from = poseFor(Math.floor(clamped), isWide);
  const to = poseFor(Math.ceil(clamped), isWide);
  const t = clamped - Math.floor(clamped);
  const mix = (a: number, b: number) => THREE.MathUtils.lerp(a, b, t);

  return {
    target: from.target.lerp(to.target, t),
    frameWidth: mix(from.frameWidth, to.frameWidth),
    frameHeight: mix(from.frameHeight, to.frameHeight),
    yaw: mix(from.yaw, to.yaw),
    pitch: mix(from.pitch, to.pitch),
  };
}
