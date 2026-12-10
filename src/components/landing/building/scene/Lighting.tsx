import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { COLORS, WALL_THICKNESS } from '../constants';
import { blendValue, dayProgress, daylightAt, type DaylightBlend } from '../daylight';
import { BUILDING_HEIGHT, STOREYS } from '../facadeLayout';
import { hourAtFocus, opennessAt } from '../focus';
import { useSceneResources } from './SceneResources';
import type { FocusRef } from './types';

const SUN_DISTANCE = 45;
const SUN_SWING = 0.95;
const SHADOW_REACH = 17;
const ROOM_LIGHT_INTENSITY = 7;
const CENTRE = new THREE.Vector3(0, BUILDING_HEIGHT / 2, 0);

const scratch = new THREE.Color();

function blendColor(target: THREE.Color, { from, to, t }: DaylightBlend, key: 'sunColor' | 'skyColor' | 'groundColor') {
  target.set(from[key]).lerp(scratch.set(to[key]), t);
}

/** One sun, a sky fill and a lamp in the open room, all following the hour of the focused floor. */
export function Lighting({ focusRef, hasShadows }: { focusRef: FocusRef; hasShadows: boolean }) {
  const { materials } = useSceneResources();
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const skyRef = useRef<THREE.HemisphereLight>(null);
  const roomRef = useRef<THREE.PointLight>(null);

  useFrame(() => {
    const sun = sunRef.current;
    const sky = skyRef.current;
    const room = roomRef.current;
    if (!sun || !sky || !room) return;

    const focus = focusRef.current;
    const hour = hourAtFocus(focus);
    const blend = daylightAt(hour);

    const azimuth = THREE.MathUtils.lerp(-SUN_SWING, SUN_SWING, dayProgress(hour));
    const elevation = blendValue(blend, 'sunElevation');
    sun.position
      .set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
      .multiplyScalar(SUN_DISTANCE)
      .add(CENTRE);
    sun.target.position.copy(CENTRE);
    sun.target.updateMatrixWorld();
    sun.intensity = blendValue(blend, 'sunIntensity');
    blendColor(sun.color, blend, 'sunColor');

    sky.intensity = blendValue(blend, 'skyIntensity');
    blendColor(sky.color, blend, 'skyColor');
    blendColor(sky.groundColor, blend, 'groundColor');

    const glow = blendValue(blend, 'windowGlow');
    materials.litPane.emissiveIntensity = glow * 0.95;
    materials.dimPane.emissiveIntensity = glow * 0.2;

    const nearest = STOREYS[Math.min(Math.max(Math.round(focus), 0), STOREYS.length - 1)];
    room.position.set(0, nearest.baseY + nearest.wallHeight * 0.75, nearest.frontZ - WALL_THICKNESS - 0.2);
    room.intensity = opennessAt(focus, nearest.index) * ROOM_LIGHT_INTENSITY;
  });

  return (
    <group>
      <hemisphereLight ref={skyRef} />
      <directionalLight
        ref={sunRef}
        castShadow={hasShadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SHADOW_REACH}
        shadow-camera-right={SHADOW_REACH}
        shadow-camera-top={SHADOW_REACH}
        shadow-camera-bottom={-SHADOW_REACH}
        shadow-camera-far={SUN_DISTANCE * 2}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <pointLight ref={roomRef} color={COLORS.lamp} distance={6} intensity={0} />
    </group>
  );
}
